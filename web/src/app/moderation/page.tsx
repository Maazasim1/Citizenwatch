'use client';

import { useEffect, useState } from 'react';
import { ShieldAlert, CheckCircle, XCircle, AlertOctagon, Clock, Eye } from 'lucide-react';
import Link from 'next/link';
import Navbar from '../../components/Navbar';

interface Report {
    id: string;
    title: string;
    description: string;
    type: string;
    status: string;
    severity: number | null;
    latitude: number;
    longitude: number;
    createdAt: string;
    author: { email: string | null; phone: string | null };
    multimedia: { url: string; type: string }[];
}

const statusColors: Record<string, string> = {
    PENDING: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    VERIFIED: 'text-green-400 bg-green-400/10 border-green-400/20',
    REJECTED: 'text-red-400 bg-red-400/10 border-red-400/20',
    ESCALATED: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
};

export default function ModerationPage() {
    const [reports, setReports] = useState<Report[]>([]);
    const [selected, setSelected] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchReports = () => {
        setLoading(true);
        fetch('http://localhost:3001/api/reports?status=PENDING')
            .then((res) => res.json())
            .then((data) => { setReports(data.reports || []); setLoading(false); })
            .catch(() => setLoading(false));
    };

    useEffect(() => { fetchReports(); }, []);

    const handleAction = async (reportId: string, action: 'VERIFIED' | 'REJECTED' | 'ESCALATED') => {
        await fetch(`http://localhost:3001/api/reports/${reportId}/moderate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: action }),
        });
        setSelected(null);
        fetchReports();
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
            <Navbar />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-center gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-bold">Moderation Queue</h1>
                        <p className="text-slate-400 text-sm mt-1">Review and verify incoming citizen reports</p>
                    </div>
                    <span className="ml-auto text-sm bg-slate-800 border border-slate-700 text-slate-300 px-4 py-2 rounded-lg">
                        {reports.filter(r => r.status === 'PENDING').length} Pending
                    </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

                    {/* Report Queue */}
                    <div className="lg:col-span-2 space-y-3">
                        {loading ? (
                            <div className="text-slate-500 text-sm text-center py-12">Loading queue...</div>
                        ) : reports.length === 0 ? (
                            <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl">
                                <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3 opacity-60" />
                                <p className="text-slate-400 font-medium">Queue is clear!</p>
                                <p className="text-slate-500 text-sm">No reports pending review.</p>
                            </div>
                        ) : (
                            reports.map((report) => (
                                <button
                                    key={report.id}
                                    onClick={() => setSelected(report)}
                                    className={`w-full text-left bg-slate-900 border rounded-xl p-4 transition-all shadow-sm relative overflow-hidden ${selected?.id === report.id ? 'border-indigo-500 bg-indigo-500/5' : 'border-slate-800 hover:border-slate-700'}`}
                                >
                                    <div className={`absolute left-0 top-0 bottom-0 w-1 ${report.severity && report.severity > 5 ? 'bg-rose-500' : 'bg-amber-500'}`} />
                                    <div className="pl-3">
                                        <div className="flex justify-between items-start mb-1">
                                            <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${statusColors[report.status]}`}>
                                                {report.status}
                                            </span>
                                            <span className="text-xs text-slate-500">
                                                {new Date(report.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <p className="font-semibold text-slate-100 text-sm mt-2">{report.title}</p>
                                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{report.description}</p>
                                        <div className="flex items-center gap-2 mt-3">
                                            <span className="text-xs text-slate-500">{report.type.replace(/_/g, ' ')}</span>
                                            {report.multimedia.length > 0 && (
                                                <span className="text-xs text-indigo-400 flex items-center gap-1">
                                                    <Eye className="w-3 h-3" /> {report.multimedia.length} attachment(s)
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>

                    {/* Detail Panel */}
                    <div className="lg:col-span-3">
                        {selected ? (
                            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sticky top-24">
                                <div className="flex items-start justify-between mb-6">
                                    <div>
                                        <h2 className="text-xl font-bold text-slate-100">{selected.title}</h2>
                                        <p className="text-sm text-slate-400 mt-1">
                                            Submitted by: {selected.author?.email || selected.author?.phone || 'Anonymous'}
                                        </p>
                                    </div>
                                    <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${statusColors[selected.status]}`}>
                                        {selected.status}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">Crime Type</p>
                                        <p className="text-sm font-medium text-slate-200">{selected.type.replace(/_/g, ' ')}</p>
                                    </div>
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">AI Severity Score</p>
                                        <p className="text-sm font-medium text-slate-200">{selected.severity ?? 'Unscored'} / 10</p>
                                    </div>
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">Location</p>
                                        <p className="text-sm font-mono text-slate-200">{selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}</p>
                                    </div>
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">Reported At</p>
                                        <p className="text-sm text-slate-200">{new Date(selected.createdAt).toLocaleString()}</p>
                                    </div>
                                </div>

                                <div className="mb-6">
                                    <p className="text-xs text-slate-500 mb-2 font-semibold uppercase tracking-wider">Description</p>
                                    <p className="text-sm text-slate-300 leading-relaxed bg-slate-800/30 rounded-xl p-4 border border-slate-700/50">
                                        {selected.description}
                                    </p>
                                </div>

                                {selected.multimedia.length > 0 && (
                                    <div className="mb-6">
                                        <p className="text-xs text-slate-500 mb-2 font-semibold uppercase tracking-wider">Evidence</p>
                                        <div className="flex flex-wrap gap-2">
                                            {selected.multimedia.map((m, i) => (
                                                <a
                                                    key={i}
                                                    href={m.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-slate-800 border border-slate-700 text-indigo-400 hover:text-indigo-300 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors"
                                                >
                                                    <Eye className="w-3 h-3" />
                                                    {m.type === 'VIDEO' ? 'View Video' : 'View Image'} #{i + 1}
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                {selected.status === 'PENDING' && (
                                    <div className="flex gap-3 pt-4 border-t border-slate-800">
                                        <button
                                            onClick={() => handleAction(selected.id, 'VERIFIED')}
                                            className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95 shadow-lg shadow-green-600/20"
                                        >
                                            <CheckCircle className="w-4 h-4" /> Approve
                                        </button>
                                        <button
                                            onClick={() => handleAction(selected.id, 'ESCALATED')}
                                            className="flex-1 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95 shadow-lg shadow-purple-600/20"
                                        >
                                            <AlertOctagon className="w-4 h-4" /> Escalate
                                        </button>
                                        <button
                                            onClick={() => handleAction(selected.id, 'REJECTED')}
                                            className="flex-1 flex items-center justify-center gap-2 bg-slate-700 hover:bg-red-700 text-slate-200 hover:text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all active:scale-95"
                                        >
                                            <XCircle className="w-4 h-4" /> Reject
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center py-24 border border-dashed border-slate-800 rounded-2xl">
                                <Clock className="w-12 h-12 text-slate-700 mb-4" />
                                <p className="text-slate-400 font-medium">Select a report</p>
                                <p className="text-slate-600 text-sm">Click any report from the queue to review it here</p>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
