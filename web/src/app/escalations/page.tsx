'use client';

import { useEffect, useState } from 'react';
import { AlertOctagon, Eye, CheckCircle } from 'lucide-react';
import Navbar from '../../components/Navbar';
import { useAuth } from '../../context/AuthContext';

// Define Report interface with only fields needed
interface Report {
    id: string;
    title: string;
    description: string;
    type: string;
    status: string;
    severity: number | null;
    severityConfidence: number | null;
    latitude: number;
    longitude: number;
    createdAt: string;
    author: { email: string | null; phone: string | null };
    multimedia: { url: string; type: string }[];
}

export default function EscalationsPage() {
    const { token, user } = useAuth();
    const [reports, setReports] = useState<Report[]>([]);
    const [selected, setSelected] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);

    const canView = user?.role === 'ADMIN' || user?.role === 'LAW_ENFORCEMENT';

    useEffect(() => {
        setLoading(true);
        if (!token || !canView) {
            setReports([]);
            setLoading(false);
            return;
        }

        fetch(`http://localhost:3001/api/reports?status=ESCALATED`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        })
            .then((res) => res.json())
            .then((data) => { setReports(data.reports || []); setLoading(false); })
            .catch(() => setLoading(false));
    }, [token, canView]);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
            <Navbar />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex items-center gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2"><AlertOctagon className="w-6 h-6 text-purple-500" /> Escalated Reports</h1>
                        <p className="text-slate-400 text-sm mt-1">High-priority reports flagged by moderators for manual review.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Report Queue */}
                    <div className="lg:col-span-2 space-y-3 max-h-[calc(100vh-12rem)] overflow-y-auto pr-2">
                        {!canView ? (
                            <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl px-4">
                                <p className="text-slate-400 font-medium">Not authorized</p>
                            </div>
                        ) : loading ? (
                            <div className="text-slate-500 text-sm text-center py-12">Loading escalated reports...</div>
                        ) : reports.length === 0 ? (
                            <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl">
                                <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3 opacity-60" />
                                <p className="text-slate-400 font-medium">No active escalations</p>
                            </div>
                        ) : (
                            reports.map((report) => (
                                <button
                                    key={report.id}
                                    onClick={() => setSelected(report)}
                                    className={`w-full text-left bg-slate-900 border rounded-xl p-4 transition-all shadow-sm relative overflow-hidden ${selected?.id === report.id ? 'border-purple-500 bg-purple-500/5' : 'border-slate-800 hover:border-slate-700'}`}
                                >
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border text-purple-400 bg-purple-400/10 border-purple-400/20">
                                            ESCALATED
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            {new Date(report.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="font-semibold text-slate-100 text-sm mt-2">{report.title}</p>
                                    <div className="flex items-center gap-2 mt-3 block">
                                        <span className="text-xs text-slate-500">{report.type.replace(/_/g, ' ')}</span>
                                        {report.multimedia.length > 0 && (
                                            <span className="text-xs text-indigo-400 flex items-center gap-1">
                                                <Eye className="w-3 h-3" /> {report.multimedia.length} attachment(s)
                                            </span>
                                        )}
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
                                    <h2 className="text-xl font-bold text-slate-100">{selected.title}</h2>
                                    <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border text-purple-400 bg-purple-400/10 border-purple-400/20">
                                        ESCALATED
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">Crime Type</p>
                                        <p className="text-sm font-medium text-slate-200">{selected.type.replace(/_/g, ' ')}</p>
                                    </div>
                                    <div className="bg-slate-800/50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500 mb-1">Location</p>
                                        <p className="text-sm font-mono text-slate-200">{selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}</p>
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
                                                <a key={i} href={m.url} target="_blank" rel="noopener noreferrer" className="bg-slate-800 border border-slate-700 text-indigo-400 hover:text-indigo-300 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 transition-colors">
                                                    <Eye className="w-3 h-3" /> View Source #{i + 1}
                                                </a>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}
