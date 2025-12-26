import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

import { User } from '../models/user.model.js';
import { Company } from '../models/company.model.js';
import { Job } from '../models/job.model.js';

dotenv.config();

const DEMO_RECRUITER_EMAIL = 'demo.recruiter@jobportal.local';
const DEMO_COMPANY_NAME = 'Demo Hiring Company';

function buildJobs({ companyId, recruiterId }) {
    const common = {
        company: companyId,
        created_by: recruiterId,
        location: 'Remote',
        jobType: 'Full-time',
        position: 1,
        requirements: [
            'Strong communication skills',
            'Ability to work in a team',
            'Problem-solving mindset',
            'Experience with Git and code reviews'
        ]
    };

    const frontend = Array.from({ length: 10 }, (_, i) => ({
        ...common,
        title: `Frontend Developer (React) - Demo #${i + 1}`,
        description:
            'Build responsive UIs in React, collaborate with backend teams, and deliver accessible components using modern best practices.',
        salary: 80000 + i * 1500,
        experienceLevel: 1 + (i % 5),
        requirements: [
            'React (hooks, state management)',
            'HTML/CSS, responsive design',
            'REST APIs integration',
            'Basic performance and accessibility knowledge'
        ]
    }));

    const backend = Array.from({ length: 10 }, (_, i) => ({
        ...common,
        title: `Backend Developer (Node.js) - Demo #${i + 1}`,
        description:
            'Design and build REST APIs with Node/Express, integrate MongoDB, and implement secure auth and scalable services.',
        salary: 90000 + i * 1700,
        experienceLevel: 1 + (i % 6),
        requirements: [
            'Node.js and Express.js',
            'MongoDB/Mongoose data modeling',
            'JWT/auth concepts',
            'API design, validation, error handling'
        ]
    }));

    const dataScience = Array.from({ length: 10 }, (_, i) => ({
        ...common,
        title: `Data Scientist - Demo #${i + 1}`,
        description:
            'Analyze datasets, build predictive models, and communicate insights to stakeholders. Work with experiments and dashboards.',
        salary: 95000 + i * 2000,
        experienceLevel: 1 + (i % 7),
        requirements: [
            'Python and data analysis workflows',
            'Statistics and experiment design',
            'ML model training/evaluation',
            'SQL and data wrangling'
        ]
    }));

    return [...frontend, ...backend, ...dataScience];
}

async function ensureDemoRecruiter() {
    let recruiter = await User.findOne({ email: DEMO_RECRUITER_EMAIL });
    if (recruiter) return recruiter;

    const passwordHash = await bcrypt.hash('password123', 10);
    recruiter = await User.create({
        fullname: 'Demo Recruiter',
        email: DEMO_RECRUITER_EMAIL,
        phoneNumber: 9999999999,
        password: passwordHash,
        role: 'recruiter',
        isVerified: true,
        profile: {
            bio: 'Demo recruiter account used for seeding jobs.',
            profilePhoto: ''
        }
    });

    return recruiter;
}

async function ensureDemoCompany(recruiterId) {
    let company = await Company.findOne({ name: DEMO_COMPANY_NAME });
    if (company) return company;

    company = await Company.create({
        name: DEMO_COMPANY_NAME,
        description: 'Demo company used to publish sample jobs.',
        website: 'https://example.com',
        location: 'Remote',
        logo: '',
        userId: recruiterId
    });

    await User.findByIdAndUpdate(recruiterId, {
        'profile.company': company._id
    });

    return company;
}

async function seedDemoJobs() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is missing. Please set it in backend/.env');
    }

    await mongoose.connect(process.env.MONGO_URI);

    const recruiter = await ensureDemoRecruiter();
    const company = await ensureDemoCompany(recruiter._id);

    const jobsToCreate = buildJobs({ companyId: company._id, recruiterId: recruiter._id });
    const titles = jobsToCreate.map((j) => j.title);

    const existing = await Job.find({
        created_by: recruiter._id,
        company: company._id,
        title: { $in: titles }
    }).select('title');

    const existingTitles = new Set(existing.map((j) => j.title));
    const missingJobs = jobsToCreate.filter((j) => !existingTitles.has(j.title));

    if (missingJobs.length === 0) {
        console.log('Demo jobs already exist. Nothing to insert.');
        return;
    }

    const inserted = await Job.insertMany(missingJobs);
    console.log(`Inserted ${inserted.length} demo jobs under "${DEMO_COMPANY_NAME}".`);
}

seedDemoJobs()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('Failed to seed demo jobs:', err);
        process.exit(1);
    });
