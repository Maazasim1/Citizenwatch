import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';

const router = Router();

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

        const user = await prisma.user.create({
            data: {
                email,
                phone,
                password: hashedPassword,
                role: role || 'CITIZEN',
            }
        });

        res.status(201).json({ user: { id: user.id, email: user.email, phone: user.phone, role: user.role } });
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

        const token = jwt.sign(
            { userId: user.id, role: user.role },
            process.env.JWT_SECRET || 'citizenwatch_secret_default',
            { expiresIn: '24h' }
        );

        res.json({ token, user: { id: user.id, role: user.role, email: user.email, phone: user.phone } });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Login failed' });
    }
});

export default router;
