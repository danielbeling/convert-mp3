import { useConversions } from './hooks/useConversions';
import UrlInput from './components/UrlInput';
import ConversionCard from './components/ConversionCard';
import DownloadAllBanner from './components/DownloadAllBanner';
import { FaTrash, FaMusic } from 'react-icons/fa';
import { MdLibraryMusic } from 'react-icons/md';


export default function App() {
  const {
    jobs,
    loading,
    convert,
    downloadOne,
    downloadAll,
    clearAll,
    doneCount,
    activeCount,
    errorCount,
  } = useConversions();

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="header">
        <div className="header-badge">
          <MdLibraryMusic style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
          YouTube MP3 Converter
        </div>
        <h1>Converta vídeos do<br />YouTube em MP3</h1>
        <p>Cole uma ou várias URLs, converta em segundos e baixe todas de uma vez.</p>
      </header>

      {/* ── Main Card ── */}
      <main className="main-card">
        {/* URL Input */}
        <UrlInput onConvert={convert} loading={loading} />

        {/* Only render the results section if there are jobs */}
        {jobs.length > 0 && (
          <>
            <div className="divider" />

            {/* Stats Row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <div className="stats-row">
                {doneCount > 0 && (
                  <span className="stat-chip">
                    <span className="dot" style={{ background: 'var(--success)' }} />
                    {doneCount} concluído{doneCount > 1 ? 's' : ''}
                  </span>
                )}
                {activeCount > 0 && (
                  <span className="stat-chip">
                    <span className="dot" style={{ background: 'var(--accent2)' }} />
                    {activeCount} convertendo
                  </span>
                )}
                {errorCount > 0 && (
                  <span className="stat-chip">
                    <span className="dot" style={{ background: 'var(--error)' }} />
                    {errorCount} com erro
                  </span>
                )}
              </div>
              <button className="btn btn-ghost" onClick={clearAll} style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FaTrash size={12} /> Limpar lista
              </button>
            </div>

            {/* Download All Banner */}
            <DownloadAllBanner
              doneCount={doneCount}
              totalCount={jobs.length}
              onDownloadAll={downloadAll}
            />

            {/* Conversion List */}
            {jobs.length > 0 && (
              <div className="conversion-list">
                {jobs.map(job => (
                  <ConversionCard
                    key={job.id}
                    job={job}
                    onDownload={downloadOne}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {jobs.length === 0 && !loading && (
          <>
            <div className="divider" />
            <div className="empty-state">
              <div className="empty-icon">
                <FaMusic />
              </div>
              <p>Cole as URLs acima e clique em <strong>Converter</strong><br />para começar.</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
