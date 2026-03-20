import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { computeSeverityLLM } from '../services/llmSeverity';

const router = Router();

// Local pilot storage for uploads (served as `/uploads/...` by the API server).
const uploadDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname) || '';
        const unique = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        cb(null, `${unique}${ext}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
    fileFilter: (req, file, cb) => {
        const mt = file.mimetype || '';
        if (mt.startsWith('image/') || mt.startsWith('video/')) return cb(null, true);
        return cb(new Error('Only image/* and video/* are allowed'));
    },
});

// Middleware to verify JWT token + session inactivity (PRD FR-03).
const authenticate = async (req: Request, res: Response, next: Function) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Authentication required' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'citizenwatch_secret_default') as any;
        const tokenId = decoded?.tokenId as string | undefined;
        if (!tokenId) return res.status(401).json({ error: 'Invalid token session' });

        // Inactivity window: 24 hours.
        const now = new Date();
        const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

        const session = await prisma.session.findUnique({
            where: { tokenId },
            select: { lastActivityAt: true, revokedAt: true },
        });

        if (!session || session.revokedAt) {
            return res.status(401).json({ error: 'Session revoked' });
        }
        if (session.lastActivityAt < cutoff) {
            return res.status(401).json({ error: 'Session expired due to inactivity' });
        }

        // Update activity timestamp.
        await prisma.session.update({
            where: { tokenId },
            data: { lastActivityAt: now },
        });

        (req as any).user = decoded;
        return next();
    } catch {
        return res.status(401).json({ error: 'Invalid token' });
    }
};

const roleAllowsModeration = (role: unknown) => {
    return role === 'MODERATOR' || role === 'ADMIN';
};

const clampSeverity = (n: number) => {
    if (Number.isNaN(n)) return 1;
    return Math.max(1, Math.min(10, Math.round(n)));
};

// Lightweight placeholder severity scoring (to be replaced by the ML model later).
const computeSeverity = (params: {
    type: string;
    createdAt: Date;
    authorId: string;
    existingVerifiedByAuthorCount: number;
}) => {
    const { type, createdAt, existingVerifiedByAuthorCount } = params;

    const baseByType: Record<string, number> = {
        ARMED_ROBBERY: 9,
        VEHICLE_CRIME: 6,
        VANDALISM: 3,
        ASSAULT: 8,
        THEFT: 5,
        OTHER: 4,
    };

    const base = baseByType[type] ?? 4;
    const hour = createdAt.getHours();
    const nightBoost = hour >= 19 || hour <= 5 ? 1 : 0; // simple time-of-day adjustment
    const repeatBoost = Math.min(2, Math.floor(existingVerifiedByAuthorCount / 3)); // ~repeat offender signal

    const severity = clampSeverity(base + nightBoost + repeatBoost);

    // Confidence heuristic: higher when type is known + when repeatBoost is present.
    const typeKnown = Object.prototype.hasOwnProperty.call(baseByType, type);
    const confidence = Math.max(
        0.2,
        Math.min(0.95, 0.55 + (typeKnown ? 0.15 : 0) + severity / 10 * 0.25 + repeatBoost * 0.02),
    );

    return { severity, confidence };
};

const getDistanceFromLatLonInMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // Radius of the earth in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
};

const findDuplicate = async (lat: number, lon: number): Promise<string | null> => {
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentReports = await prisma.report.findMany({
        where: { createdAt: { gte: fifteenMinsAgo } },
        select: { id: true, latitude: true, longitude: true }
    });

    for (const rr of recentReports) {
        const dist = getDistanceFromLatLonInMeters(lat, lon, rr.latitude, rr.longitude);
        if (dist <= 200) return rr.id;
    }
    return null;
};

// Anonymous report submission (no auth required)
router.post('/anonymous', upload.array('media'), async (req: Request, res: Response) => {
    try {
        const { title, description, type, latitude, longitude } = req.body;

        const latitudeNum = parseFloat(String(latitude));
        const longitudeNum = parseFloat(String(longitude));
        if ([latitudeNum, longitudeNum].some((n) => Number.isNaN(n))) {
            return res.status(400).json({ error: 'Invalid latitude/longitude' });
        }

        const files = (req.files as Express.Multer.File[]) || [];

        // Find or create anonymous user
        let anonUser = await prisma.user.findFirst({ where: { email: 'anonymous@citizenwatch.internal' } });
        if (!anonUser) {
            const bcrypt = await import('bcryptjs');
            anonUser = await prisma.user.create({
                data: { email: 'anonymous@citizenwatch.internal', password: await bcrypt.hash('anon', 10), role: 'CITIZEN' }
            });
        }

        const baseUrl = `${req.protocol}://${req.get('host')}`;
        const multimedia =
            files.length > 0
                ? files.map((f) => ({
                    url: `${baseUrl}/uploads/${f.filename}`,
                    // Prisma expects the MediaType enum literal ('VIDEO' | 'IMAGE').
                    type: f.mimetype.startsWith('video/') ? ('VIDEO' as const) : ('IMAGE' as const),
                }))
                : [];

        const duplicateOfId = await findDuplicate(latitudeNum, longitudeNum);
        const isDuplicate = !!duplicateOfId;

        const report = await prisma.report.create({
            data: {
                title,
                description,
                type,
                latitude: latitudeNum,
                longitude: longitudeNum,
                status: 'PENDING',
                authorId: anonUser.id,
                multimedia: multimedia.length > 0 ? { create: multimedia } : undefined,
                isDuplicate,
                duplicateOfId,
            },
            include: { multimedia: true },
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
        
        const latitudeNum = parseFloat(String(latitude));
        const longitudeNum = parseFloat(String(longitude));
        
        const duplicateOfId = await findDuplicate(latitudeNum, longitudeNum);
        const isDuplicate = !!duplicateOfId;

        const report = await prisma.report.create({
            data: {
                title, description, type, latitude: latitudeNum, longitude: longitudeNum, status: 'PENDING', authorId: userId,
                multimedia: { create: media?.map((m: any) => ({ url: m.url, type: m.type })) || [] },
                isDuplicate,
                duplicateOfId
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
        const { status, type, timeRange } = req.query;
        const whereClause: any = {};
        if (status) whereClause.status = status as string;
        if (type) whereClause.type = type as string;

        const v = String(timeRange ?? '').toLowerCase();
        let from: Date | undefined;
        const now = new Date();
        if (v === '24h') from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        else if (v === '7d' || v === '7day' || v === '7days') from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        else if (v === '30d' || v === '30day' || v === '30days') from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        if (from) whereClause.createdAt = { gte: from };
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

// Moderation queue:
// - Pending reports
// - Also include VERIFIED reports with low severity confidence, so they remain reviewable (PRD FR-28).
router.get('/queue', authenticate, async (req: Request, res: Response) => {
    try {
        const rawThreshold = req.query.lowConfidenceThreshold ?? '0.6';
        const threshold = parseFloat(String(rawThreshold));
        const lowConfidence = Number.isNaN(threshold) ? 0.6 : threshold;

        const actor = (req as any).user as { userId?: string; role?: string };
        const actorRole = actor?.role;
        if (!roleAllowsModeration(actorRole)) {
            return res.status(403).json({ error: 'Not authorized to view moderation queue' });
        }

        const reports = await prisma.report.findMany({
            where: {
                OR: [
                    { status: 'PENDING' },
                    {
                        status: 'VERIFIED',
                        severityConfidence: { lt: lowConfidence },
                    },
                ],
            },
            include: { multimedia: true, author: { select: { email: true, phone: true } } },
            orderBy: { createdAt: 'desc' },
        });

        res.json({ reports, lowConfidenceThreshold: lowConfidence });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch moderation queue' });
    }
});

// Moderate a report (approve / reject / escalate)
router.post('/:id/moderate', authenticate, async (req: Request, res: Response) => {
    try {
        const idParam = req.params.id;
        const id = Array.isArray(idParam) ? idParam[0] : idParam;
        if (!id) {
            return res.status(400).json({ error: 'Invalid report id' });
        }

        const { status, reason } = req.body as {
            status: 'VERIFIED' | 'REJECTED' | 'ESCALATED';
            reason?: string;
        };
        const actor = (req as any).user as { userId?: string; role?: string };
        const actorId = actor?.userId;
        const actorRole = actor?.role;

        if (!actorId || !roleAllowsModeration(actorRole)) {
            return res.status(403).json({ error: 'Not authorized to moderate' });
        }

        if (!['VERIFIED', 'REJECTED', 'ESCALATED'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const trimmedReason = (reason ?? '').trim();
        if (!trimmedReason) {
            return res.status(400).json({ error: 'Reason is required' });
        }

        // Load report before updating so we can compute severity when VERIFIED.
        const existing = await prisma.report.findUnique({ where: { id } });
        if (!existing) return res.status(404).json({ error: 'Report not found' });

        const report = await prisma.report.update({
            where: { id },
            data: {
                status,
                severity:
                    status === 'VERIFIED'
                        ? undefined // computed below in a second update for clarity
                        : null,
                severityConfidence: status === 'VERIFIED' ? undefined : null,
            },
        });

        let updated = report;
        if (status === 'VERIFIED') {
            const verifiedByAuthorCount = await prisma.report.count({
                where: {
                    authorId: existing.authorId,
                    status: 'VERIFIED',
                    NOT: { id: existing.id },
                },
            });

            const computed = await computeSeverityLLM({
                title: existing.title,
                description: existing.description,
                type: existing.type,
                createdAt: existing.createdAt,
                existingVerifiedByAuthorCount: verifiedByAuthorCount,
            });

            updated = await prisma.report.update({
                where: { id: existing.id },
                data: {
                    severity: computed.severity,
                    severityConfidence: computed.confidence,
                },
            });
        }

        await prisma.moderationAudit.create({
            data: {
                reportId: existing.id,
                actorId,
                actionStatus: status,
                reason: trimmedReason,
            },
        });

        if (['VERIFIED', 'REJECTED'].includes(status) && existing.authorId) {
            await prisma.notification.create({
                data: {
                    userId: existing.authorId,
                    reportId: existing.id,
                    type: 'STATUS_UPDATE',
                    message: `Your report "${existing.title}" has been ${status.toLowerCase()}.`
                }
            });
        }

        res.json({ report: updated });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to moderate report' });
    }
});

export default router;
