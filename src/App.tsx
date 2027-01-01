import { LocationPanel } from './components/LocationPanel.tsx'
import { Results } from './components/Results.tsx'
import { StatusMessage } from './components/StatusMessage.tsx'
import { useOnline } from './hooks/useBrowser.ts'
import { useLocation } from './hooks/useLocation.ts'
import { usePharmacyData } from './hooks/usePharmacyData.ts'
import { LanguageContext, useLanguageState } from './i18n/index.ts'

export function App() {
  const { language, t, toggle } = useLanguageState()
  const online = useOnline()
  const location = useLocation()
  const pharmacies = usePharmacyData()
  const origin = location.state.status === 'ready' ? location.state.origin : null
  const data = pharmacies.state

  return (
    <LanguageContext value={{ language, t }}>
      <div className="mx-auto max-w-6xl px-4 pb-10">
        <header className="flex items-start justify-between gap-4 py-5">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-pine">{t.title}</h1>
            <p className="mt-1 text-soft">{t.intro}</p>
          </div>
          <button type="button" className="btn-secondary shrink-0" lang={language === 'fi' ? 'en' : 'fi'} onClick={toggle}>
            {t.switchLanguage}
          </button>
        </header>

        <div role="status">
          {!online && (
            <div className="mb-6">
              <StatusMessage>{t.offline}</StatusMessage>
            </div>
          )}
        </div>
        <main className="space-y-6">
          <div className="max-w-xl">
            <LocationPanel
              state={location.state}
              online={online}
              onLocate={location.locate}
              onAddress={location.setAddress}
            />
          </div>
          {data.status === 'failed' && (
            <div role="alert">
              <StatusMessage action={{ label: t.retry, onClick: pharmacies.retry }}>{t.dataFailed}</StatusMessage>
            </div>
          )}
          {origin && data.status === 'loading' && <p role="status">{t.loadingData}</p>}
          {origin && data.status === 'ready' && <Results origin={origin} source={data} />}
        </main>

        <footer className="mt-10 space-y-1 border-t border-line pt-4 text-sm text-soft">
          <p className="font-semibold text-ink">{t.disclaimer}</p>
          {data.status === 'ready' && (
            <p>
              {t.dataDate(
                new Intl.DateTimeFormat(language === 'fi' ? 'fi-FI' : 'en-GB', {
                  dateStyle: 'long',
                  timeZone: 'Europe/Helsinki',
                }).format(new Date(data.data.updatedAt)),
              )}
            </p>
          )}
          <p>
            <a className="mr-4 inline-flex min-h-6 items-center underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              {t.dataCredit}
            </a>
            <a className="mr-4 inline-flex min-h-6 items-center underline" href="https://digitransit.fi/en/developers/" target="_blank" rel="noreferrer">
              {t.addressCredit}
            </a>
          </p>
        </footer>
      </div>
    </LanguageContext>
  )
}
