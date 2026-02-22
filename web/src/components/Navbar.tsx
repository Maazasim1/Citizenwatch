'use client';

import { ShieldAlert, LogOut, User as UserIcon, Shield, Siren } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';

const roleBadge: Record<string, { label: string; className: string }> = {
    CITIZEN: { label: 'Citizen', className: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
    MODERATOR: { label: 'Moderator', className: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
    LAW_ENFORCEMENT: { label: 'Inspector', className: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    ADMIN: { label: 'Admin', className: 'bg-rose-500/10 text-rose-400 border-rose-500/20' },
};

export default function Navbar() {
    const { user, loading, logout } = useAuth();
    const router = useRouter();

    const handleLogout = () => {
        logout();
        router.push('/login');
    };

    return (
        <nav className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                {/* Logo */}
                <Link href="/" className="flex items-center space-x-2">
                    <ShieldAlert className="w-7 h-7 text-rose-500" />
                    <span className="font-bold text-xl tracking-tight text-slate-100">
                        Citizen<span className="text-rose-500">watch</span>
                    </span>
                </Link>

                {/* Center nav links */}
                <div className="hidden md:flex items-center space-x-1">
                    <Link href="/" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all">
                        Live Map
                    </Link>
                    <Link href="/report" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all">
                        Submit Report
                    </Link>
                    {user && (user.role === 'MODERATOR' || user.role === 'ADMIN') && (
                        <Link href="/moderation" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all flex items-center gap-1.5">
                            <Siren className="w-3.5 h-3.5" />
                            Moderation
                        </Link>
                    )}
                    {user && user.role === 'LAW_ENFORCEMENT' && (
                        <Link href="/moderation" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5" />
                            Intelligence
                        </Link>
                    )}
                </div>

                {/* Right: Auth state */}
                <div className="flex items-center gap-3">
                    {loading ? (
                        <div className="w-8 h-8 rounded-full bg-slate-800 animate-pulse" />
                    ) : user ? (
                        <>
                            {/* Role badge */}
                            <span className={`hidden sm:inline-flex text-xs font-semibold px-2.5 py-1 rounded-full border ${roleBadge[user.role]?.className}`}>
                                {roleBadge[user.role]?.label}
                            </span>
                            {/* Avatar + email */}
                            <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5">
                                <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center">
                                    <UserIcon className="w-3.5 h-3.5 text-white" />
                                </div>
                                <span className="text-xs text-slate-300 font-medium max-w-[120px] truncate">
                                    {user.email || user.phone}
                                </span>
                            </div>
                            {/* Logout */}
                            <button
                                onClick={handleLogout}
                                className="text-slate-500 hover:text-rose-400 transition-colors p-1.5 hover:bg-slate-800 rounded-lg"
                                title="Sign out"
                            >
                                <LogOut className="w-4 h-4" />
                            </button>
                        </>
                    ) : (
                        <>
                            <Link href="/login" className="text-sm font-medium text-slate-400 hover:text-white transition-colors">
                                Sign In
                            </Link>
                            <Link
                                href="/report"
                                className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-all shadow-lg shadow-rose-600/20 active:scale-95"
                            >
                                Report Incident
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}
