'use client';

import { ShieldAlert, LogOut, User as UserIcon, Shield, Siren, Bell } from 'lucide-react';
import { useState, useEffect } from 'react';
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
    const { user, loading, token, logout } = useAuth();
    const router = useRouter();

    const [notifications, setNotifications] = useState<any[]>([]);
    const [showNotifs, setShowNotifs] = useState(false);

    useEffect(() => {
        if (!token) return;
        const fetchNotifs = async () => {
            try {
                const res = await fetch('http://localhost:3001/api/notifications', {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await res.json();
                if (data.notifications) setNotifications(data.notifications);
            } catch (e) { console.error(e); }
        };
        fetchNotifs();
        const interval = setInterval(fetchNotifs, 30000); 
        return () => clearInterval(interval);
    }, [token]);

    const markAsRead = async (id: string) => {
        try {
            await fetch(`http://localhost:3001/api/notifications/${id}/read`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` }
            });
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
        } catch (e) {}
    };

    const unreadCount = notifications.filter(n => !n.isRead).length;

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
                    <Link href="/route" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all">
                        Safe Route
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
                    {user && (user.role === 'LAW_ENFORCEMENT' || user.role === 'ADMIN') && (
                        <Link href="/route" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5" />
                            Intelligence
                        </Link>
                    )}
                    {user && (user.role === 'ADMIN' || user.role === 'LAW_ENFORCEMENT') && (
                        <Link href="/escalations" className="text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 px-3 py-2 rounded-lg transition-all flex items-center gap-1.5">
                            <Siren className="w-3.5 h-3.5" />
                            Escalations
                        </Link>
                    )}
                </div>

                {/* Right: Auth state */}
                <div className="flex items-center gap-3">
                    {loading ? (
                        <div className="w-8 h-8 rounded-full bg-slate-800 animate-pulse" />
                    ) : user ? (
                        <>
                            {/* Notifications */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowNotifs(!showNotifs)}
                                    className="p-2 text-slate-400 hover:text-white transition-colors relative mt-1 block"
                                    title="Notifications"
                                >
                                    <Bell className="w-5 h-5" />
                                    {unreadCount > 0 && (
                                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                                    )}
                                </button>
                                
                                {showNotifs && (
                                    <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-2 z-50 overflow-hidden">
                                        <div className="px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                                            <span className="font-semibold text-sm">Notifications</span>
                                            {unreadCount > 0 && <span className="text-xs text-rose-400 bg-rose-500/10 px-2 rounded-full">{unreadCount} New</span>}
                                        </div>
                                        <div className="max-h-80 overflow-y-auto">
                                            {notifications.length === 0 ? (
                                                <div className="px-4 py-6 text-center text-sm text-slate-500">No recent activity</div>
                                            ) : (
                                                notifications.map(n => (
                                                    <div 
                                                        key={n.id} 
                                                        className={`px-4 py-3 border-b border-slate-800/50 cursor-pointer transition-colors ${!n.isRead ? 'bg-slate-800/50 hover:bg-slate-800' : 'hover:bg-slate-800/30'}`}
                                                        onClick={() => !n.isRead && markAsRead(n.id)}
                                                    >
                                                        <p className={`text-sm ${!n.isRead ? 'text-slate-200' : 'text-slate-400'}`}>{n.message}</p>
                                                        <p className="text-xs text-slate-500 mt-1">{new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString()}</p>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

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
