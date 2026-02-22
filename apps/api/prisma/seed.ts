import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('Start seeding...');

    // Clean up existing data to prevent unique constraint failures on multiple runs
    await prisma.multimedia.deleteMany();
    await prisma.report.deleteMany();
    await prisma.user.deleteMany();

    // Create hashed passwords
    const basePassword = await bcrypt.hash('password123', 10);

    // Seed Users
    const citizen1 = await prisma.user.create({
        data: {
            email: 'fatima@example.com',
            phone: '+923001234567',
            password: basePassword,
            role: 'CITIZEN'
        }
    });

    const moderator1 = await prisma.user.create({
        data: {
            email: 'sana.mod@example.com',
            phone: '+923009876543',
            password: basePassword,
            role: 'MODERATOR'
        }
    });

    const le_analyst = await prisma.user.create({
        data: {
            email: 'khalid.inspector@sindhpolice.gov.pk',
            phone: '+923211234567',
            password: basePassword,
            role: 'LAW_ENFORCEMENT'
        }
    });

    console.log('Created Users:', { citizen1: citizen1.email, moderator1: moderator1.email, le: le_analyst.email });

    // Seed Reports (Mock Hotspots)
    // Coordinates targeted around Karachi (Latitude: ~24.86, Longitude: ~67.00)

    const report1 = await prisma.report.create({
        data: {
            title: 'Street Robbery observed',
            description: 'Two individuals on a motorcycle intercepted a vehicle. Armed. Suspects fled southbound.',
            type: 'ARMED_ROBBERY',
            latitude: 24.8607,
            longitude: 67.0011,
            severity: 8,
            status: 'VERIFIED',
            authorId: citizen1.id,
            multimedia: {
                create: [
                    { url: 'https://example.com/mock-video-1.mp4', type: 'VIDEO' }
                ]
            }
        }
    });

    const report2 = await prisma.report.create({
        data: {
            title: 'Vandalism at public park',
            description: 'Group of teens damaging park benches and lights.',
            type: 'VANDALISM',
            latitude: 24.8715,
            longitude: 67.0305,
            severity: 3,
            status: 'PENDING',
            authorId: citizen1.id
        }
    });

    const report3 = await prisma.report.create({
        data: {
            title: 'Vehicle break-in',
            description: 'Window smashed on parked Civic, laptop bag stolen.',
            type: 'VEHICLE_CRIME',
            latitude: 24.8522,
            longitude: 67.0210,
            severity: 5,
            status: 'VERIFIED',
            authorId: citizen1.id
        }
    });

    console.log('Created Reports:', { report1: report1.title, report2: report2.title, report3: report3.title });
    console.log('Seeding finished.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
