import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import jwt from 'jsonwebtoken';

const router = Router();

// Re-using the minimal authenticate logic to fetch user context
const authenticate = async (req: Request, res: Response, next: Function) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Auth required' });
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'citizenwatch_secret_default') as any;
        (req as any).user = decoded;
        next();
    } catch {
        return res.status(401).json({ error: 'Auth required' });
    }
};

router.get('/', authenticate, async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user.userId;
        const notifications = await prisma.notification.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
        res.json({ notifications });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
});

router.post('/:id/read', authenticate, async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user.userId;
        const { id } = req.params;
        
        const notif = await prisma.notification.findUnique({ where: { id } });
        if (!notif || notif.userId !== userId) {
            return res.status(404).json({ error: 'Not found' });
        }

        const updated = await prisma.notification.update({
            where: { id },
            data: { isRead: true }
        });
        
        res.json({ success: true, notification: updated });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to mark as read' });
    }
});

export default router;
