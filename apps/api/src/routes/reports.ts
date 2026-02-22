import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import jwt from 'jsonwebtoken';

const router = Router();

// Middleware to verify JWT token
const authenticate = (req: Request, res: Response, next: Function) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'citizenwatch_secret_default');
        (req as any).user = decoded;
        next();
    } catch {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// Anonymous report submission (no auth required)
router.post('/anonymous', async (req: Request, res: Response) => {
    try {
        const { title, description, type, latitude, longitude } = req.body;
        // Find or create anonymous user
        let anonUser = await prisma.user.findFirst({ where: { email: 'anonymous@citizenwatch.internal' } });
        if (!anonUser) {
            const bcrypt = await import('bcryptjs');
            anonUser = await prisma.user.create({
                data: { email: 'anonymous@citizenwatch.internal', password: await bcrypt.hash('anon', 10), role: 'CITIZEN' }
            });
        }
        const report = await prisma.report.create({
            data: { title, description, type, latitude, longitude, status: 'PENDING', authorId: anonUser.id }
        });
        res.status(201).json({ report });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create report' });
    }
});

// Authenticated report submission
router.post('/', authenticate, async (req: Request, res: Response) => {
    try {
        const { title, description, type, latitude, longitude, media } = req.body;
        const userId = (req as any).user.userId;
        const report = await prisma.report.create({
            data: {
                title, description, type, latitude, longitude, status: 'PENDING', authorId: userId,
                multimedia: { create: media?.map((m: any) => ({ url: m.url, type: m.type })) || [] }
            },
            include: { multimedia: true }
        });
        res.status(201).json({ report });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create report' });
    }
});

// Get all reports (with optional filters)
router.get('/', async (req: Request, res: Response) => {
    try {
        const { status, type } = req.query;
        const whereClause: any = {};
        if (status) whereClause.status = status as string;
        if (type) whereClause.type = type as string;
        const reports = await prisma.report.findMany({
            where: whereClause,
            include: { multimedia: true, author: { select: { email: true, phone: true } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json({ reports });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch reports' });
    }
});

// Moderate a report (approve / reject / escalate)
router.post('/:id/moderate', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { status } = req.body as { status: 'VERIFIED' | 'REJECTED' | 'ESCALATED' };
        if (!['VERIFIED', 'REJECTED', 'ESCALATED'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        const report = await prisma.report.update({
            where: { id },
            data: { status }
        });
        res.json({ report });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to moderate report' });
    }
});

export default router;
