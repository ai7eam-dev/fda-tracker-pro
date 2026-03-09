import React, { useState, useEffect } from 'react';
import { extractFDAData } from './services/geminiService';
import { format } from 'date-fns';
import { AlertCircle, FileText, Pill, ExternalLink, Loader2, Calendar } from 'lucide-react';

type Tab = 'drugs' | 'patents' | 'warnings';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('drugs');
  const [loading, setLoading] = useState(false);
  const [cache, setCache] = useState<Record<string, any[]>>({});
  const [displayData, setDisplayData] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    const cacheKey = activeTab;

    if (cache[cacheKey]) {
      setDisplayData(cache[cacheKey]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {

      let endpoint = '';
      if (activeTab === 'drugs') {
        endpoint = `/api/fda/approved-drugs`;
      } else if (activeTab === 'patents') {
        endpoint = `/api/fda/new-patents`;
      } else if (activeTab === 'warnings') {
        endpoint = `/api/fda/warning-letters`;
      }

      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error(`Failed to fetch data from FDA (${response.status})`);
      }
      const result = await response.json();
      
      if (!result.data || result.data.trim() === '') {
        throw new Error('No data found for the selected criteria.');
      }

      let extracted = await extractFDAData(activeTab, result.data);
      
      if (Array.isArray(extracted)) {
        // Deduplicate
        const uniqueMap = new Map();
        extracted.forEach(item => {
          let key = '';
          if (activeTab === 'drugs') key = item.nameEn;
          else if (activeTab === 'patents') key = item.patentNumber;
          else if (activeTab === 'warnings') key = item.companyNameEn;
          
          if (key && !uniqueMap.has(key)) {
            uniqueMap.set(key, item);
          }
        });
        extracted = Array.from(uniqueMap.values());

        // Ensure data is sorted by date descending
        extracted = extracted.sort((a: any, b: any) => {
          let dateA = a.approvalDate || a.addedDate || a.warningDate || '';
          let dateB = b.approvalDate || b.addedDate || b.warningDate || '';
          const timeA = new Date(dateA).getTime();
          const timeB = new Date(dateB).getTime();
          if (isNaN(timeA) && isNaN(timeB)) return 0;
          if (isNaN(timeA)) return 1;
          if (isNaN(timeB)) return -1;
          return timeB - timeA;
        });
      } else {
        extracted = [];
      }

      setCache(prev => ({ ...prev, [cacheKey]: extracted }));
      setDisplayData(extracted);

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred while fetching data.');
      setDisplayData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-xl font-semibold tracking-tight">FDA Tracker Pro</h1>
            </div>
            <div className="flex items-center space-x-4">
              {/* Date picker removed */}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex space-x-1 bg-slate-200/50 p-1 rounded-xl mb-8 w-fit">
          <button
            onClick={() => setActiveTab('drugs')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'drugs' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}
          >
            <Pill className="h-4 w-4" />
            <span>Approved Drugs (已批准药物)</span>
          </button>
          <button
            onClick={() => setActiveTab('patents')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'patents' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}
          >
            <FileText className="h-4 w-4" />
            <span>New Patents (新增专利)</span>
          </button>
          <button
            onClick={() => setActiveTab('warnings')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'warnings' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}
          >
            <AlertCircle className="h-4 w-4" />
            <span>Warning Letters (被警告企业)</span>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-8 rounded-r-md">
            <div className="flex">
              <div className="flex-shrink-0">
                <AlertCircle className="h-5 w-5 text-red-500" />
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-10 w-10 text-indigo-600 animate-spin mb-4" />
            <p className="text-slate-500 font-medium">Fetching and analyzing FDA data...</p>
            <p className="text-slate-400 text-sm mt-2">This may take a moment as AI processes the documents.</p>
          </div>
        ) : (
          <>
            <div className="bg-white shadow-sm border border-slate-200 rounded-xl overflow-hidden">
              {activeTab === 'drugs' && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Drug Name (EN/ZH)</th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Company (EN/ZH)</th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Active Ingredient (EN/ZH)</th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Efficacy/Indication (EN/ZH)</th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Approval Date</th>
                        <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Source</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                      {displayData.length === 0 ? (
                        <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">No data available for this period.</td></tr>
                      ) : (
                        displayData.map((item: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 text-sm text-slate-900">
                            <div className="font-medium">{item.nameEn}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{item.nameZh}</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            <div className="font-medium">{item.companyEn || 'N/A'}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.companyZh || ''}</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            <div className="font-medium">{item.activeIngredientEn || 'N/A'}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.activeIngredientZh || ''}</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            <div className="font-medium">{item.indicationEn || 'N/A'}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.indicationZh || ''}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.approvalDate}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-900 inline-flex items-center">
                              View <ExternalLink className="ml-1 h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'patents' && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Patent Number</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Patent Name (EN/ZH)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Assignee/Company (EN/ZH)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type (EN/ZH)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Added Date</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Expiration Date</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Source</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {displayData.length === 0 ? (
                      <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-500">No data available for this period.</td></tr>
                    ) : (
                      displayData.map((item: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{item.patentNumber}</td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            <div className="font-medium">{item.patentNameEn || 'N/A'}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.patentNameZh || ''}</div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            <div className="font-medium">{item.assigneeEn || 'N/A'}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.assigneeZh || ''}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                            <div className="font-medium">{item.typeEn}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.typeZh}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.addedDate}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.expirationDate}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-900 inline-flex items-center">
                              View <ExternalLink className="ml-1 h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'warnings' && (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Company (EN/ZH)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Warning Type (EN/ZH)</th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
                      <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Source</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {displayData.length === 0 ? (
                      <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">No data available for this period.</td></tr>
                    ) : (
                      displayData.map((item: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                            <div className="font-medium">{item.companyNameEn}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{item.companyNameZh}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                            <div className="font-medium">{item.warningTypeEn}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{item.warningTypeZh}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.warningDate}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:text-indigo-900 inline-flex items-center">
                              View <ExternalLink className="ml-1 h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </>
        )}
      </main>
    </div>
  );
}
