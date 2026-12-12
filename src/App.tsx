import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Cpu,
  Database,
  Download,
  FileText,
  Layers,
  Menu,
  ShieldAlert,
  Sigma,
  SlidersHorizontal,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { AIStateWrapper } from './components/AIStateWrapper.tsx';
import { AnalyticalObjectivesSection } from './components/AnalyticalObjectivesSection.tsx';
import { BusinessApplicationsSection } from './components/BusinessApplicationsSection.tsx';
import { DataQualitySection } from './components/DataQualitySection.tsx';
import { DatasetProfileSection } from './components/DatasetProfileSection.tsx';
import { MlRecommendationsSection } from './components/MlRecommendationsSection.tsx';
import { OverviewSection } from './components/OverviewSection.tsx';
import { PreprocessingSection } from './components/PreprocessingSection.tsx';
import { StatisticalTechniquesSection } from './components/StatisticalTechniquesSection.tsx';
import { UploadWorkbench } from './components/UploadWorkbench.tsx';
import type {
  AIAdvisoryResult,
  DatasetProfile,
  SampleDatasetInfo,
} from './types/analytics.ts';
import { formatBytes } from './utils/formatters.ts';
import { exportJsonReport, exportPdfReport } from './utils/reportExport.ts';

type DashboardSection =
  | 'overview'
  | 'profile'
  | 'quality'
  | 'preprocessing'
  | 'objectives'
  | 'ml'
  | 'statistics'
  | 'business';

const NAV_ITEMS: Array<{
  id: DashboardSection;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'profile', label: 'Dataset Profile', icon: Database },
  { id: 'quality', label: 'Data Quality', icon: ShieldAlert },
  { id: 'preprocessing', label: 'Preprocessing Recommendations', icon: SlidersHorizontal },
  { id: 'objectives', label: 'Analytical Objectives', icon: Target },
  { id: 'ml', label: 'Machine Learning Recommendations', icon: Cpu },
  { id: 'statistics', label: 'Statistical Techniques', icon: Sigma },
  { id: 'business', label: 'Business Applications', icon: Briefcase },
];

export default function App() {
  const [samples, setSamples] = useState<SampleDatasetInfo[]>([]);
  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [lastSource, setLastSource] = useState<
    { type: 'file'; file: File } | { type: 'sample'; sampleId: string } | null
  >(null);

  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [advisory, setAdvisory] = useState<AIAdvisoryResult | null>(null);
  const [selectedObjectiveId, setSelectedObjectiveId] = useState<string>('');

  const [isProfiling, setIsProfiling] = useState(false);
  const [processingStage, setProcessingStage] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/samples')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.samples) setSamples(data.samples);
      })
      .catch(() => {
        // Non-fatal if samples list fails to prefetch
      });
  }, []);

  const requestAdvisory = useCallback(async (computedProfile: DatasetProfile) => {
    setIsAiLoading(true);
    setAiError(null);
    setAdvisory(null);

    try {
      const response = await fetch('/api/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: computedProfile }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate AI analytical recommendations.');
      }
      const result = data.advisory as AIAdvisoryResult;
      setAdvisory(result);
      if (result.analyticalObjectives.length > 0) {
        setSelectedObjectiveId(result.analyticalObjectives[0].id);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI advisory service.');
    } finally {
      setIsAiLoading(false);
    }
  }, []);

  const handleUploadFile = useCallback(
    async (file: File, sheetName?: string) => {
      setIsProfiling(true);
      setProcessingStage('Parsing file and computing column statistics...');
      setUploadError(null);
      setLastSource({ type: 'file', file });

      try {
        const formData = new FormData();
        formData.append('file', file);
        if (sheetName) formData.append('sheetName', sheetName);

        const response = await fetch('/api/profile', {
          method: 'POST',
          body: formData,
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || 'Unable to parse uploaded file.');
        }
        const computedProfile = data.profile as DatasetProfile;
        setProfile(computedProfile);
        setActiveSection('overview');
        setIsProfiling(false);
        void requestAdvisory(computedProfile);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Dataset upload failed.');
        setIsProfiling(false);
      }
    },
    [requestAdvisory],
  );

  const handleSelectSample = useCallback(
    async (sampleId: string, sheetName?: string) => {
      setIsProfiling(true);
      setProcessingStage('Loading sample dataset and computing profile...');
      setUploadError(null);
      setLastSource({ type: 'sample', sampleId });

      try {
        const response = await fetch(`/api/samples/${encodeURIComponent(sampleId)}/profile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sheetName ? { sheetName } : {}),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || 'Unable to load sample dataset.');
        }
        const computedProfile = data.profile as DatasetProfile;
        setProfile(computedProfile);
        setActiveSection('overview');
        setIsProfiling(false);
        void requestAdvisory(computedProfile);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Sample dataset load failed.');
        setIsProfiling(false);
      }
    },
    [requestAdvisory],
  );

  const handleSheetChange = (newSheet: string) => {
    if (!lastSource) return;
    if (lastSource.type === 'file') {
      void handleUploadFile(lastSource.file, newSheet);
    } else {
      void handleSelectSample(lastSource.sampleId, newSheet);
    }
  };

  const handleReset = () => {
    setProfile(null);
    setAdvisory(null);
    setAiError(null);
    setUploadError(null);
    setLastSource(null);
    setActiveSection('overview');
  };

  if (!profile) {
    return (
      <UploadWorkbench
        samples={samples}
        isProcessing={isProfiling}
        processingStage={processingStage}
        error={uploadError}
        onUploadFile={(file) => void handleUploadFile(file)}
        onSelectSample={(id) => void handleSelectSample(id)}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return (
          <OverviewSection
            profile={profile}
            advisory={advisory}
            isAiLoading={isAiLoading}
            aiError={aiError}
            onRetryAi={() => void requestAdvisory(profile)}
          />
        );
      case 'profile':
        return <DatasetProfileSection profile={profile} />;
      case 'quality':
        return <DataQualitySection profile={profile} />;
      case 'preprocessing':
        return (
          <AIStateWrapper
            advisory={advisory}
            isLoading={isAiLoading}
            error={aiError}
            sectionTitle="Preprocessing Recommendations"
            onRetry={() => void requestAdvisory(profile)}
          >
            {(adv) => <PreprocessingSection advisory={adv} />}
          </AIStateWrapper>
        );
      case 'objectives':
        return (
          <AIStateWrapper
            advisory={advisory}
            isLoading={isAiLoading}
            error={aiError}
            sectionTitle="Analytical Objectives"
            onRetry={() => void requestAdvisory(profile)}
          >
            {(adv) => (
              <AnalyticalObjectivesSection
                advisory={adv}
                onInspectAlgorithms={(objId) => {
                  setSelectedObjectiveId(objId);
                  setActiveSection('ml');
                }}
              />
            )}
          </AIStateWrapper>
        );
      case 'ml':
        return (
          <AIStateWrapper
            advisory={advisory}
            isLoading={isAiLoading}
            error={aiError}
            sectionTitle="Machine Learning Recommendations"
            onRetry={() => void requestAdvisory(profile)}
          >
            {(adv) => (
              <MlRecommendationsSection
                advisory={adv}
                selectedObjectiveId={selectedObjectiveId}
                onSelectObjective={setSelectedObjectiveId}
              />
            )}
          </AIStateWrapper>
        );
      case 'statistics':
        return (
          <AIStateWrapper
            advisory={advisory}
            isLoading={isAiLoading}
            error={aiError}
            sectionTitle="Statistical Techniques"
            onRetry={() => void requestAdvisory(profile)}
          >
            {(adv) => <StatisticalTechniquesSection advisory={adv} />}
          </AIStateWrapper>
        );
      case 'business':
        return (
          <AIStateWrapper
            advisory={advisory}
            isLoading={isAiLoading}
            error={aiError}
            sectionTitle="Business Applications"
            onRetry={() => void requestAdvisory(profile)}
          >
            {(adv) => <BusinessApplicationsSection advisory={adv} />}
          </AIStateWrapper>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Dark-Blue Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-white border-r border-slate-900">
        <div className="h-16 px-6 flex items-center border-b border-slate-800/80">
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Analytics Advisor
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors text-left cursor-pointer ${
                  isActive
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3 text-xs">
          <div className="space-y-1">
            <div className="text-slate-400">Active Dataset</div>
            <div className="font-medium text-white truncate" title={profile.metadata.filename}>
              {profile.metadata.filename}
            </div>
            <div className="font-mono text-slate-400 tabular-nums">
              {profile.metadata.rowCount.toLocaleString()} rows · {profile.metadata.columnCount} cols ·{' '}
              {formatBytes(profile.metadata.fileSize)}
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload New Dataset
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-full bg-slate-950 text-white flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-base font-bold text-white">Analytics Advisor</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-300 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors text-left ${
                      isActive ? 'bg-blue-900 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleReset();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-slate-900 border border-slate-800 rounded-lg"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload New Dataset
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-900"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="truncate max-w-[180px] sm:max-w-[260px]">
                    {profile.metadata.filename}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-blue-900 truncate">{activeNav.label}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {profile.metadata.availableSheets && profile.metadata.availableSheets.length > 1 && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  <select
                    aria-label="Select Excel worksheet"
                    value={profile.metadata.sheetName}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    disabled={isProfiling}
                    className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900"
                  >
                    {profile.metadata.availableSheets.map((s) => (
                      <option key={s} value={s}>
                        Sheet: {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => exportJsonReport(profile, advisory)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => exportPdfReport(profile, advisory)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Export PDF
              </button>
            </div>
          </div>
        </header>

        {/* Active Section Viewport */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
          <div className="mb-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">{activeNav.label}</h1>
          </div>
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
