import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';
import { randomUUID } from 'crypto';

const router = Router();

const INACTIVITY_HOURS = 24;

const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

router.post('/register', async (req: Request, res: Response) => {
    try {
        const { email, phone, password, role } = req.body;

        if (!email && !phone) {
            return res.status(400).json({ error: 'Email or phone required' });
        }

        if (!password) {
            return res.status(400).json({ error: 'Password required' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const otpCode = generateOTP();
        const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

        const user = await prisma.user.create({
            data: {
                email,
                phone,
                password: hashedPassword,
                role: role || 'CITIZEN',
                otpCode,
                otpExpiresAt,
                otpVerified: false
            }
        });

        console.log(`\n\n[MOCK SMS] -> OTP for ${user.email || user.phone} is: ${otpCode}\n\n`);

        res.status(201).json({ requiresOtp: true, userId: user.id, message: 'OTP sent' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

router.post('/login', async (req: Request, res: Response) => {
    try {
        const { email, phone, password } = req.body;

        if (!password || (!email && !phone)) {
            return res.status(400).json({ error: 'Credentials required' });
        }

        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { email: email || undefined },
                    { phone: phone || undefined }
                ]
            }
        });

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const otpCode = generateOTP();
        const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.user.update({
            where: { id: user.id },
            data: { otpCode, otpExpiresAt, otpVerified: false }
        });

        console.log(`\n\n[MOCK SMS] -> OTP for ${user.email || user.phone} is: ${otpCode}\n\n`);

        res.json({ requiresOtp: true, userId: user.id, message: 'OTP sent' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Login failed' });
    }
});

router.post('/verify-otp', async (req: Request, res: Response) => {
    try {
        const { userId, otpCode } = req.body;

        if (!userId || !otpCode) {
            return res.status(400).json({ error: 'Missing parameters' });
        }

        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) return res.status(404).json({ error: 'User not found' });

        if (user.otpCode !== otpCode) {
            return res.status(401).json({ error: 'Invalid OTP' });
        }

        if (user.otpExpiresAt && new Date() > user.otpExpiresAt) {
            return res.status(401).json({ error: 'OTP expired' });
        }

        await prisma.user.update({
            where: { id: userId },
            data: { otpVerified: true, otpCode: null, otpExpiresAt: null }
        });

        const tokenId = randomUUID();

        await prisma.session.create({
            data: { tokenId, userId: user.id },
        });

        const token = jwt.sign(
            { userId: user.id, role: user.role, tokenId },
            process.env.JWT_SECRET || 'citizenwatch_secret_default',
            { expiresIn: '7d' },
        );

        res.json({ token, user: { id: user.id, role: user.role, email: user.email, phone: user.phone } });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'OTP Verification failed' });
    }
});

// Optional: revoke a session on logout.
router.post('/logout', async (req: Request, res: Response) => {
    try {
        const auth = req.header('Authorization');
        const token = auth?.replace('Bearer ', '');
        if (!token) return res.status(401).json({ error: 'Not authenticated' });

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'citizenwatch_secret_default') as any;
        const tokenId = decoded?.tokenId as string | undefined;
        if (!tokenId) return res.status(400).json({ error: 'Invalid token' });

        await prisma.session.updateMany({
            where: { tokenId, revokedAt: null },
            data: { revokedAt: new Date() },
        });

        res.json({ ok: true });
    } catch {
        res.status(401).json({ error: 'Invalid token' });
    }
});

export default router;
