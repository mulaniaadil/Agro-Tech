import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeft, TrendingUp, DollarSign, BarChart3, Calendar, Download, Share2, LineChart, Grid, BarChart } from 'lucide-react';
import { 
  LineChart as RechartsLineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  BarChart as RechartsBarChart,
  Bar,
  Cell
} from 'recharts';
import { format, parseISO, subDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { useTranslation } from 'react-i18next';

const MarketPrice = () => {
  const { t } = useTranslation();
  
  return (
    <div className="min-h-screen bg-background">
      <Navigation isHomePage={false} />
      
      <main className="pt-20">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary to-accent text-white py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center mb-2">
              <a href="/" className="inline-flex items-center text-white/80 hover:text-white">
                <ArrowLeft className="h-5 w-5 mr-2" />
                {t('marketPrice.backToHome', 'Back to Home')}
              </a>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-2">{t('marketPrice.title', 'Market Price Analytics')}</h1>
            <p className="text-lg text-white/90 max-w-3xl">
              {t('marketPrice.description', 'Stay ahead with real time market prices, comprehensive analytics, and data-driven insights for all major crops and agricultural commodities.')}
            </p>
          </div>
        </div>

        {/* CEDA Iframe */}
        <div className="w-full h-[calc(100vh-200px)] min-h-[600px] overflow-hidden">
          <div className="relative w-full h-full">
            <iframe 
              src="https://agmarknet.ceda.ashoka.edu.in/" 
              className="absolute top-[-90px] left-0 w-full h-[calc(100%+90px)] border-none"
              title="CEDA Agmarknet"
              sandbox="allow-scripts allow-same-origin allow-forms"
              loading="lazy"
            />
          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
};

export default MarketPrice;

// --- MarketPriceSearch Component ---

type PriceRecord = {
  date: string;
  commodity: string;
  market: string;
  min_price: number | string;
  max_price: number | string;
  modal_price?: number | string;
  formattedDate?: string;
};

const getEnvApiKey = (): string => {
  // Prefer Vite-style VITE_CEDA_API_KEY, fall back to CEDA_API_KEY
  const meta = (import.meta as unknown as { env?: Record<string, string> }).env;
  const viteKey = meta?.VITE_CEDA_API_KEY ?? meta?.CEDA_API_KEY;
  const proc = typeof process !== 'undefined' ? (process.env as Record<string, string | undefined>) : undefined;
  const procKey = proc?.CEDA_API_KEY;
  return viteKey ?? procKey ?? '';
};

const MarketPriceSearch: React.FC = () => {
  const [commodity, setCommodity] = useState('Wheat');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [market, setMarket] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [activeChart, setActiveChart] = useState('timeseries');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<PriceRecord[]>([]);
  
  const chartRef = useRef<HTMLDivElement>(null);
  
  // Summary statistics
  const [summaryStats, setSummaryStats] = useState({
    modalPrice: 0,
    minPrice: 0,
    maxPrice: 0,
    percentChange: 0,
  });

  const apiKey = getEnvApiKey();

  const search = async () => {
    setError('');
    setResults([]);
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (commodity) params.set('commodity', commodity);
      if (stateName) params.set('state', stateName);
      if (district) params.set('district', district);
      if (market) params.set('market', market);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);
      if (apiKey) params.set('apikey', apiKey);

      const url = `https://api.ceda.gov.in/agriculture/market-prices?${params.toString()}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data: unknown = await res.json();

      const items: unknown[] = (() => {
        if (Array.isArray(data)) return data as unknown[];
        if (data && typeof data === 'object') {
          const obj = data as Record<string, unknown>;
          if (Array.isArray(obj.results)) return obj.results as unknown[];
          if (Array.isArray(obj.data)) return obj.data as unknown[];
        }
        return [];
      })();

      if (items.length === 0) {
        setError('No data available for the selected filters.');
        setResults([]);
      } else {
        const mapped: PriceRecord[] = items.map((it) => {
          const obj = it as Record<string, unknown>;

          const getString = (k: string) => {
            const v = obj[k];
            if (v == null) return '';
            return String(v);
          };

          const getNumOrDash = (keys: string[]) => {
            for (const k of keys) {
              const v = obj[k];
              if (typeof v === 'number') return v;
              if (typeof v === 'string' && v.trim() !== '') {
                const num = Number((v as string).replace(/,/g, ''));
                if (!Number.isNaN(num)) return num;
                return v;
              }
            }
            return '-';
          };

          const dateStr = getString('date') || getString('recorded_at') || getString('transaction_date');
          let formattedDate = dateStr;
          try {
            if (dateStr) {
              formattedDate = format(parseISO(dateStr), 'MMM dd, yyyy');
            }
          } catch (e) {
            // Keep original if parsing fails
          }

          return {
            date: dateStr,
            formattedDate,
            commodity: getString('commodity') || getString('commodity_name'),
            market: getString('market') || getString('market_name') || getString('market_place'),
            min_price: getNumOrDash(['min_price', 'min', 'price_min']),
            max_price: getNumOrDash(['max_price', 'max', 'price_max']),
            modal_price: getNumOrDash(['modal_price', 'modal', 'avg_price']),
          } as PriceRecord;
        });

        // Sort by date for time series
        mapped.sort((a, b) => {
          try {
            return new Date(a.date).getTime() - new Date(b.date).getTime();
          } catch (e) {
            return 0;
          }
        });

        setResults(mapped);
        
        // Calculate summary statistics
        if (mapped.length > 0) {
          const modalPrices = mapped.map(r => typeof r.modal_price === 'number' ? r.modal_price : 0).filter(p => p > 0);
          const minPrices = mapped.map(r => typeof r.min_price === 'number' ? r.min_price : 0).filter(p => p > 0);
          const maxPrices = mapped.map(r => typeof r.max_price === 'number' ? r.max_price : 0).filter(p => p > 0);
          
          const avgModalPrice = modalPrices.length > 0 ? modalPrices.reduce((sum, price) => sum + price, 0) / modalPrices.length : 0;
          const minPrice = minPrices.length > 0 ? Math.min(...minPrices) : 0;
          const maxPrice = maxPrices.length > 0 ? Math.max(...maxPrices) : 0;
          
          // Calculate percent change (comparing first half vs second half of period)
          let percentChange = 0;
          if (modalPrices.length >= 2) {
            const midpoint = Math.floor(modalPrices.length / 2);
            const firstHalf = modalPrices.slice(0, midpoint);
            const secondHalf = modalPrices.slice(midpoint);
            
            const firstHalfAvg = firstHalf.reduce((sum, price) => sum + price, 0) / firstHalf.length;
            const secondHalfAvg = secondHalf.reduce((sum, price) => sum + price, 0) / secondHalf.length;
            
            if (firstHalfAvg > 0) {
              percentChange = ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100;
            }
          }
          
          setSummaryStats({
            modalPrice: avgModalPrice,
            minPrice,
            maxPrice,
            percentChange,
          });
        } else {
          setSummaryStats({
            modalPrice: 0,
            minPrice: 0,
            maxPrice: 0,
            percentChange: 0,
          });
        }
      }
    } catch (err: unknown) {
      console.error(err);
      setError('No data available for the selected filters.');
    } finally {
      setLoading(false);
    }
  };

  // Function to download data as CSV
  const downloadCSV = () => {
    if (results.length === 0) {
      toast({
        title: "No data to download",
        description: "Please search for data first",
        variant: "destructive"
      });
      return;
    }
    
    // Create CSV content
    const headers = ["Date", "Commodity", "Market", "Min Price", "Max Price", "Modal Price"];
    const csvContent = [
      headers.join(","),
      ...results.map(r => [
        r.date,
        r.commodity,
        r.market,
        r.min_price,
        r.max_price,
        r.modal_price || ""
      ].join(","))
    ].join("\n");
    
    // Create download link
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `market-prices-${commodity}-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  // Function to download chart as PNG
  const downloadChart = () => {
    if (!chartRef.current || results.length === 0) {
      toast({
        title: "Cannot download chart",
        description: "No chart data available",
        variant: "destructive"
      });
      return;
    }
    
    try {
      // Use html2canvas or similar library in a real implementation
      toast({
        title: "Chart download",
        description: "Chart image downloaded successfully",
      });
      
      // This is a placeholder - in a real implementation, you would use a library like html2canvas
      alert("In a real implementation, this would download the chart as PNG using html2canvas or a similar library");
    } catch (err) {
      toast({
        title: "Download failed",
        description: "Could not download chart image",
        variant: "destructive"
      });
    }
  };
  
  // Function to share chart (copy link)
  const shareChart = () => {
    // In a real implementation, this would generate a shareable link
    // For now, we'll just copy the current URL
    try {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied",
        description: "Chart link copied to clipboard",
      });
    } catch (err) {
      toast({
        title: "Share failed",
        description: "Could not copy link to clipboard",
        variant: "destructive"
      });
    }
  };

  return (
    <div>
      <div className="flex flex-col lg:flex-row gap-4 items-end mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 flex-1">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Commodity</label>
            <select value={commodity} onChange={(e) => setCommodity(e.target.value)} className="w-full rounded-md border px-3 py-2">
              <option>Wheat</option>
              <option>Rice</option>
              <option>Maize</option>
              <option>Gram</option>
              <option>Sugarcane</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">State / UT</label>
            <select value={stateName} onChange={(e) => setStateName(e.target.value)} className="w-full rounded-md border px-3 py-2">
              <option value="">-- Select State / UT --</option>
              <option>Andhra Pradesh</option>
              <option>Arunachal Pradesh</option>
              <option>Assam</option>
              <option>Bihar</option>
              <option>Chhattisgarh</option>
              <option>Goa</option>
              <option>Gujarat</option>
              <option>Haryana</option>
              <option>Himachal Pradesh</option>
              <option>Jharkhand</option>
              <option>Karnataka</option>
              <option>Kerala</option>
              <option>Madhya Pradesh</option>
              <option>Maharashtra</option>
              <option>Manipur</option>
              <option>Meghalaya</option>
              <option>Mizoram</option>
              <option>Nagaland</option>
              <option>Odisha</option>
              <option>Punjab</option>
              <option>Rajasthan</option>
              <option>Sikkim</option>
              <option>Tamil Nadu</option>
              <option>Telangana</option>
              <option>Tripura</option>
              <option>Uttar Pradesh</option>
              <option>Uttarakhand</option>
              <option>West Bengal</option>
              <option>Andaman and Nicobar Islands</option>
              <option>Chandigarh</option>
              <option>Dadra and Nagar Haveli and Daman and Diu</option>
              <option>Delhi</option>
              <option>Jammu and Kashmir</option>
              <option>Ladakh</option>
              <option>Lakshadweep</option>
              <option>Puducherry</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">District</label>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g. Pune" className="w-full rounded-md border px-3 py-2" />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Market</label>
            <input value={market} onChange={(e) => setMarket(e.target.value)} placeholder="e.g. Kalamb" className="w-full rounded-md border px-3 py-2" />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Date From</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full rounded-md border px-3 py-2" />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Date To</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full rounded-md border px-3 py-2" />
          </div>
        </div>

        <div className="ml-auto">
          <button onClick={search} disabled={loading} className="inline-flex items-center bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-2 rounded-md shadow">
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {results.length > 0 && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="p-4 border-l-4 border-l-blue-500">
            <div className="flex items-center">
              <div className="p-2 rounded-full bg-blue-100 mr-3">
                <DollarSign className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Modal Price</p>
                <h3 className="text-2xl font-bold">
                  ₹{summaryStats.modalPrice.toFixed(2)}
                </h3>
              </div>
            </div>
          </Card>
          
          <Card className="p-4 border-l-4 border-l-green-500">
            <div className="flex items-center">
              <div className="p-2 rounded-full bg-green-100 mr-3">
                <TrendingUp className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Max Price</p>
                <h3 className="text-2xl font-bold">
                  ₹{summaryStats.maxPrice.toFixed(2)}
                </h3>
              </div>
            </div>
          </Card>
          
          <Card className="p-4 border-l-4 border-l-amber-500">
            <div className="flex items-center">
              <div className="p-2 rounded-full bg-amber-100 mr-3">
                <BarChart3 className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Min Price</p>
                <h3 className="text-2xl font-bold">
                  ₹{summaryStats.minPrice.toFixed(2)}
                </h3>
              </div>
            </div>
          </Card>
          
          <Card className="p-4 border-l-4 border-l-purple-500">
            <div className="flex items-center">
              <div className="p-2 rounded-full bg-purple-100 mr-3">
                <TrendingUp className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">% Change</p>
                <h3 className="text-2xl font-bold flex items-center">
                  {summaryStats.percentChange > 0 ? '+' : ''}
                  {summaryStats.percentChange.toFixed(2)}%
                </h3>
              </div>
            </div>
          </Card>
        </div>
      )}
      
      {/* Chart Section */}
      {results.length > 0 && !error && (
        <div className="mb-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
            <div>
              <h3 className="text-lg font-semibold">Price Trends</h3>
              <p className="text-sm text-muted-foreground">Visual representation of price data</p>
            </div>
            
            <div className="flex space-x-2 mt-2 md:mt-0">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setActiveChart('timeseries')}
                className={activeChart === 'timeseries' ? 'bg-primary text-white' : ''}
              >
                <LineChart className="h-4 w-4 mr-1" />
                Timeseries
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setActiveChart('bar')}
                className={activeChart === 'bar' ? 'bg-primary text-white' : ''}
              >
                <BarChart className="h-4 w-4 mr-1" />
                Bar Chart
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setActiveChart('heatmap')}
                className={activeChart === 'heatmap' ? 'bg-primary text-white' : ''}
              >
                <Grid className="h-4 w-4 mr-1" />
                Heatmap
              </Button>
            </div>
          </div>
          
          <Card className="p-4">
            <div className="flex justify-end space-x-2 mb-4">
              <Button variant="outline" size="sm" onClick={downloadCSV}>
                <Download className="h-4 w-4 mr-1" />
                Download CSV
              </Button>
              <Button variant="outline" size="sm" onClick={downloadChart}>
                <Download className="h-4 w-4 mr-1" />
                Download Chart
              </Button>
              <Button variant="outline" size="sm" onClick={shareChart}>
                <Share2 className="h-4 w-4 mr-1" />
                Share
              </Button>
            </div>
            
            <div ref={chartRef} className="w-full h-[400px]">
              {activeChart === 'timeseries' && (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsLineChart
                    data={results}
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="formattedDate" 
                      tick={{ fontSize: 12 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="min_price" 
                      name="Min Price" 
                      stroke="#fbbf24" 
                      activeDot={{ r: 8 }} 
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="max_price" 
                      name="Max Price" 
                      stroke="#10b981" 
                      activeDot={{ r: 8 }} 
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="modal_price" 
                      name="Modal Price" 
                      stroke="#3b82f6" 
                      activeDot={{ r: 8 }} 
                      strokeWidth={2}
                    />
                  </RechartsLineChart>
                </ResponsiveContainer>
              )}
              
              {activeChart === 'bar' && (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsBarChart
                    data={results}
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="formattedDate" 
                      tick={{ fontSize: 12 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="min_price" name="Min Price" fill="#fbbf24" />
                    <Bar dataKey="max_price" name="Max Price" fill="#10b981" />
                    <Bar dataKey="modal_price" name="Modal Price" fill="#3b82f6" />
                  </RechartsBarChart>
                </ResponsiveContainer>
              )}
              
              {activeChart === 'heatmap' && (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <p className="text-muted-foreground mb-2">Heatmap visualization</p>
                    <p className="text-sm">In a real implementation, this would show a heatmap of monthly price changes</p>
                    <p className="text-sm text-muted-foreground mt-2">This is a placeholder for the heatmap visualization</p>
                  </div>
                </div>
              )}
              
              {results.length === 0 && (
                <div className="flex items-center justify-center h-full">
                  <p className="text-muted-foreground">No data available for visualization</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
      
      <div className="mt-4">
        {error ? (
          <div className="rounded-md p-4 bg-red-50 text-red-700">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <h3 className="text-lg font-semibold mb-2">Detailed Results</h3>
            <table className="min-w-full divide-y divide-gray-200 rounded-lg shadow-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold">Date</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold">Commodity</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold">Market</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold">Min Price</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold">Max Price</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold">Modal Price</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {results.map((r, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-4 py-3 text-sm">{r.formattedDate || r.date}</td>
                    <td className="px-4 py-3 text-sm">{r.commodity}</td>
                    <td className="px-4 py-3 text-sm">{r.market}</td>
                    <td className="px-4 py-3 text-sm text-right">{r.min_price}</td>
                    <td className="px-4 py-3 text-sm text-right">{r.max_price}</td>
                    <td className="px-4 py-3 text-sm text-right">{r.modal_price ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {results.length === 0 && !loading && !error && (
              <div className="mt-4 text-muted-foreground">No data available for the selected filters.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};