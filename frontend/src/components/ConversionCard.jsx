import { MdTimer, MdCheckCircle, MdError, MdDownload } from 'react-icons/md';
import { FaSync, FaMusic } from 'react-icons/fa';

function getYtThumbnail(url) {
    try {
        const u = new URL(url);
        let videoId = u.searchParams.get('v');
        if (!videoId && u.hostname === 'youtu.be') {
            videoId = u.pathname.slice(1);
        }
        if (videoId) return `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
    } catch {
        // Ignore parsing errors for invalid URLs
    }
    return null;
}

const STATUS_MAP = {
    pending: { label: 'Aguardando', icon: <MdTimer /> },
    processing: { label: 'Convertendo', icon: <FaSync className="spin" /> },
    done: { label: 'Concluído', icon: <MdCheckCircle style={{ color: 'var(--success)' }} /> },
    error: { label: 'Erro', icon: <MdError style={{ color: 'var(--error)' }} /> },
};

export default function ConversionCard({ job, onDownload }) {
    const thumb = getYtThumbnail(job.url);
    const st = STATUS_MAP[job.status] || STATUS_MAP.pending;

    return (
        <div className={`conv-card status-${job.status}`}>
            {/* Thumbnail */}
            {thumb ? (
                <img
                    className="conv-thumb"
                    src={thumb}
                    alt="thumb"
                    onError={e => { e.target.style.display = 'none'; }}
                />
            ) : (
                <div className="conv-thumb-placeholder">
                    <FaMusic />
                </div>
            )}

            {/* Info */}
            <div className="conv-info">
                <div className="conv-status" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {st.icon} {st.label}
                    {job.status === 'processing' && <span className="spinner" />}
                </div>
                <div className="conv-title" title={job.title}>{job.title}</div>
                <div className="conv-url" title={job.url}>{job.url}</div>
                {(job.status === 'pending' || job.status === 'processing') && (
                    <div className="progress-bar">
                        <div className="progress-bar-fill" />
                    </div>
                )}
                {job.status === 'error' && job.error && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--error)', marginTop: 4 }}>
                        {job.error.slice(0, 120)}
                    </div>
                )}
            </div>

            {/* Action */}
            <div className="conv-actions">
                {job.status === 'done' && (
                    <button
                        id={`download-${job.id}`}
                        className="btn btn-success"
                        onClick={() => onDownload(job)}
                        title="Baixar MP3"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                        <MdDownload size={18} /> Baixar MP3
                    </button>
                )}
            </div>
        </div>
    );
}
