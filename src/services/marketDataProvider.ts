import type {
  HistoricalCandle,
  Instrument,
  InstrumentCategory,
  MarketDepth,
  MarketStatusState,
} from '@/types/trading';

export interface MarketDataProvider {
  readonly mode: 'SIMULATED' | 'EXTERNAL';
  readonly providerLabel: string;
  searchInstruments(query: string, category?: InstrumentCategory | 'ALL'): Promise<Instrument[]>;
  getInstrument(symbol: string): Promise<Instrument | undefined>;
  getMarketSnapshot(): Promise<Instrument[]>;
  getHistoricalPrices(symbol: string, range: '1D' | '1W' | '1M' | '3M' | '1Y'): Promise<HistoricalCandle[]>;
  getMarketDepth(symbol: string): Promise<MarketDepth | undefined>;
  getMarketStatus(): Promise<{ status: MarketStatusState; label: string; isSimulated: boolean }>;
}

const DEMO_INSTRUMENTS: Instrument[] = [
  {
    id: 'idx-nifty50',
    symbol: 'NIFTY 50',
    name: 'NSE Nifty 50 Index',
    exchange: 'NSE',
    isin: 'IND000000001',
    sector: 'Benchmark Index',
    category: 'INDEX',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 27000,
    lowerCircuit: 21500,
    marketCapCr: 0,
    peRatio: 22.4,
    week52High: 26277.35,
    week52Low: 21281.45,
    description: 'Flagship benchmark index representing the weighted average of 50 of the largest Indian companies listed on the NSE.',
    beginnerSummary: 'Tracks the top 50 companies on NSE as a health gauge for the Indian stock market.',
    price: 24385.6,
    prevClose: 24210.4,
    open: 24255.0,
    high: 24432.8,
    low: 24198.15,
    vwap: 24330.2,
    volume: 0,
    bid: 0,
    ask: 0,
    isIndex: true,
  },
  {
    id: 'idx-sensex',
    symbol: 'SENSEX',
    name: 'BSE S&P Sensex Index',
    exchange: 'BSE',
    isin: 'IND000000002',
    sector: 'Benchmark Index',
    category: 'INDEX',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 88000,
    lowerCircuit: 72000,
    marketCapCr: 0,
    peRatio: 23.1,
    week52High: 85978.25,
    week52Low: 70234.4,
    description: 'Free-float market-weighted index of 30 well-established companies listed on the Bombay Stock Exchange.',
    beginnerSummary: 'Tracks 30 major blue-chip companies on BSE; India’s oldest benchmark index.',
    price: 80142.3,
    prevClose: 79628.9,
    open: 79740.0,
    high: 80290.1,
    low: 79601.5,
    vwap: 79995.0,
    volume: 0,
    bid: 0,
    ask: 0,
    isIndex: true,
  },
  {
    id: 'idx-niftybank',
    symbol: 'NIFTY BANK',
    name: 'NSE Nifty Bank Index',
    exchange: 'NSE',
    isin: 'IND000000003',
    sector: 'Banking Benchmark',
    category: 'INDEX',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 58000,
    lowerCircuit: 46000,
    marketCapCr: 0,
    peRatio: 15.8,
    week52High: 54467.35,
    week52Low: 44429.0,
    description: 'Index of the most liquid and large capitalized Indian banking stocks.',
    beginnerSummary: 'Measures the combined performance of India’s largest public and private banks.',
    price: 52180.45,
    prevClose: 52340.1,
    open: 52300.0,
    high: 52490.0,
    low: 51980.0,
    vwap: 52190.5,
    volume: 0,
    bid: 0,
    ask: 0,
    isIndex: true,
  },
  {
    id: 'idx-niftyit',
    symbol: 'NIFTY IT',
    name: 'NSE Nifty IT Index',
    exchange: 'NSE',
    isin: 'IND000000004',
    sector: 'IT Benchmark',
    category: 'INDEX',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 48000,
    lowerCircuit: 36000,
    marketCapCr: 0,
    peRatio: 31.2,
    week52High: 46088.9,
    week52Low: 32510.2,
    description: 'Tracks Indian IT services, software consulting, and technology exporters.',
    beginnerSummary: 'Measures how India’s major software and tech consulting companies are moving today.',
    price: 43215.8,
    prevClose: 42610.25,
    open: 42700.0,
    high: 43340.0,
    low: 42650.0,
    vwap: 43080.0,
    volume: 0,
    bid: 0,
    ask: 0,
    isIndex: true,
  },
  {
    id: 'eq-reliance',
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    exchange: 'NSE',
    isin: 'INE002A01018',
    sector: 'Energy & Conglomerate',
    category: 'ENERGY',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 1591.2,
    lowerCircuit: 1060.8,
    marketCapCr: 1794500,
    peRatio: 26.8,
    week52High: 1608.8,
    week52Low: 1192.4,
    description: 'India’s largest private sector conglomerate across digital services (Jio), retail, oil-to-chemicals, and new energy.',
    beginnerSummary: 'Diversified giant behind Jio telecom, Reliance Retail, and energy refining.',
    price: 1326.0,
    prevClose: 1308.5,
    open: 1312.0,
    high: 1332.4,
    low: 1306.1,
    vwap: 1321.45,
    volume: 14285400,
    bid: 1325.85,
    ask: 1326.1,
  },
  {
    id: 'eq-tcs',
    symbol: 'TCS',
    name: 'Tata Consultancy Services Ltd.',
    exchange: 'NSE',
    isin: 'INE467B01029',
    sector: 'IT Services',
    category: 'IT',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 4920.0,
    lowerCircuit: 3280.0,
    marketCapCr: 1482000,
    peRatio: 29.4,
    week52High: 4592.25,
    week52Low: 3591.5,
    description: 'Global IT services, consulting, and enterprise technology solutions leader part of the Tata Group.',
    beginnerSummary: 'India’s largest IT services exporter, helping global companies build software and cloud systems.',
    price: 4148.5,
    prevClose: 4072.1,
    open: 4085.0,
    high: 4165.0,
    low: 4079.2,
    vwap: 4131.8,
    volume: 3812400,
    bid: 4148.0,
    ask: 4148.75,
  },
  {
    id: 'eq-hdfcbank',
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    exchange: 'NSE',
    isin: 'INE040A01034',
    sector: 'Private Banking',
    category: 'BANKING',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 2130.0,
    lowerCircuit: 1420.0,
    marketCapCr: 1345000,
    peRatio: 19.2,
    week52High: 1880.0,
    week52Low: 1363.55,
    description: 'India’s largest private sector bank by assets and market capitalization offering retail and corporate banking.',
    beginnerSummary: 'India’s largest private bank, earning interest on loans and fees from banking services.',
    price: 1768.4,
    prevClose: 1779.8,
    open: 1778.0,
    high: 1785.5,
    low: 1761.2,
    vwap: 1771.9,
    volume: 11420800,
    bid: 1768.2,
    ask: 1768.55,
  },
  {
    id: 'eq-infy',
    symbol: 'INFY',
    name: 'Infosys Ltd.',
    exchange: 'NSE',
    isin: 'INE009A01021',
    sector: 'IT Services',
    category: 'IT',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 2295.0,
    lowerCircuit: 1530.0,
    marketCapCr: 798400,
    peRatio: 28.1,
    week52High: 2006.45,
    week52Low: 1358.35,
    description: 'Multinational information technology and digital transformation services company headquartered in Bengaluru.',
    beginnerSummary: 'Major global IT and consulting firm providing cloud, software, and enterprise modernization.',
    price: 1924.25,
    prevClose: 1889.0,
    open: 1895.0,
    high: 1931.0,
    low: 1890.5,
    vwap: 1916.4,
    volume: 6945200,
    bid: 1924.0,
    ask: 1924.4,
  },
  {
    id: 'eq-icicibank',
    symbol: 'ICICIBANK',
    name: 'ICICI Bank Ltd.',
    exchange: 'NSE',
    isin: 'INE090A01021',
    sector: 'Private Banking',
    category: 'BANKING',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 1548.0,
    lowerCircuit: 1032.0,
    marketCapCr: 908200,
    peRatio: 18.6,
    week52High: 1362.35,
    week52Low: 985.5,
    description: 'Leading private sector bank offering consumer, SME, and corporate banking plus insurance and asset management subsidiaries.',
    beginnerSummary: 'Major private bank known for digital retail banking and corporate lending.',
    price: 1294.75,
    prevClose: 1281.2,
    open: 1283.0,
    high: 1299.4,
    low: 1279.6,
    vwap: 1290.3,
    volume: 9123000,
    bid: 1294.6,
    ask: 1294.85,
  },
  {
    id: 'eq-sbin',
    symbol: 'SBIN',
    name: 'State Bank of India',
    exchange: 'NSE',
    isin: 'INE062A01020',
    sector: 'Public Sector Banking',
    category: 'BANKING',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 990.0,
    lowerCircuit: 660.0,
    marketCapCr: 742100,
    peRatio: 10.9,
    week52High: 912.0,
    week52Low: 600.65,
    description: 'India’s largest public sector bank with extensive branch network and treasury operations.',
    beginnerSummary: 'India’s biggest government-backed bank serving retail savers, businesses, and infrastructure.',
    price: 829.6,
    prevClose: 838.4,
    open: 837.0,
    high: 841.5,
    low: 824.9,
    vwap: 832.15,
    volume: 16840000,
    bid: 829.45,
    ask: 829.7,
  },
  {
    id: 'eq-bhartiartl',
    symbol: 'BHARTIARTL',
    name: 'Bharti Airtel Ltd.',
    exchange: 'NSE',
    isin: 'INE397D01024',
    sector: 'Telecom',
    category: 'LARGE_CAP',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 1962.0,
    lowerCircuit: 1308.0,
    marketCapCr: 938400,
    peRatio: 54.2,
    week52High: 1779.0,
    week52Low: 1098.0,
    description: 'Leading integrated telecommunications provider across India and Africa offering 5G mobile, broadband, and enterprise connectivity.',
    beginnerSummary: 'One of India’s top mobile and broadband telecom operators with steady monthly subscriber revenue.',
    price: 1642.8,
    prevClose: 1618.4,
    open: 1621.0,
    high: 1649.9,
    low: 1616.5,
    vwap: 1635.7,
    volume: 5480200,
    bid: 1642.55,
    ask: 1642.95,
  },
  {
    id: 'eq-itc',
    symbol: 'ITC',
    name: 'ITC Ltd.',
    exchange: 'NSE',
    isin: 'INE154A01025',
    sector: 'FMCG & Consumer',
    category: 'CONSUMER',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 564.0,
    lowerCircuit: 376.0,
    marketCapCr: 589200,
    peRatio: 27.9,
    week52High: 528.5,
    week52Low: 399.35,
    description: 'Diversified Indian FMCG conglomerate spanning packaged foods (Aashirvaad, Sunfeast), agribusiness, paperboards, and hotels.',
    beginnerSummary: 'Household consumer goods company making everyday staples, snacks, stationery, and more.',
    price: 472.35,
    prevClose: 476.9,
    open: 476.0,
    high: 477.8,
    low: 470.1,
    vwap: 473.5,
    volume: 18920400,
    bid: 472.25,
    ask: 472.4,
  },
  {
    id: 'eq-lt',
    symbol: 'LT',
    name: 'Larsen & Toubro Ltd.',
    exchange: 'NSE',
    isin: 'INE018A01030',
    sector: 'Infrastructure & Engineering',
    category: 'LARGE_CAP',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 4320.0,
    lowerCircuit: 2880.0,
    marketCapCr: 498600,
    peRatio: 35.4,
    week52High: 3963.5,
    week52Low: 3175.0,
    description: 'India’s premier EPC engineering, construction, defense, and infrastructure conglomerate.',
    beginnerSummary: 'Builds major highways, metro rails, power plants, and heavy engineering projects.',
    price: 3618.4,
    prevClose: 3589.1,
    open: 3594.0,
    high: 3632.0,
    low: 3585.5,
    vwap: 3610.2,
    volume: 2145600,
    bid: 3618.0,
    ask: 3618.8,
  },
  {
    id: 'eq-tatamotors',
    symbol: 'TATAMOTORS',
    name: 'Tata Motors Ltd.',
    exchange: 'NSE',
    isin: 'INE155A01022',
    sector: 'Automobiles',
    category: 'AUTO',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 954.0,
    lowerCircuit: 636.0,
    marketCapCr: 294800,
    peRatio: 9.8,
    week52High: 1179.0,
    week52Low: 718.0,
    description: 'Leading Indian automaker producing EVs, passenger SUVs, commercial trucks, and Jaguar Land Rover luxury vehicles.',
    beginnerSummary: 'Automaker behind Tata EVs, Nexon, commercial trucks, and Jaguar Land Rover.',
    price: 798.5,
    prevClose: 816.2,
    open: 814.0,
    high: 817.5,
    low: 794.2,
    vwap: 803.1,
    volume: 21540000,
    bid: 798.35,
    ask: 798.6,
  },
  {
    id: 'eq-maruti',
    symbol: 'MARUTI',
    name: 'Maruti Suzuki India Ltd.',
    exchange: 'NSE',
    isin: 'INE585B01010',
    sector: 'Automobiles',
    category: 'AUTO',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 13680.0,
    lowerCircuit: 9120.0,
    marketCapCr: 362400,
    peRatio: 25.6,
    week52High: 13680.0,
    week52Low: 9832.0,
    description: 'India’s largest passenger car manufacturer with a nationwide dealership and service network.',
    beginnerSummary: 'India’s highest-selling passenger car brand (Swift, Brezza, Grand Vitara).',
    price: 11420.0,
    prevClose: 11345.0,
    open: 11360.0,
    high: 11475.0,
    low: 11330.0,
    vwap: 11408.5,
    volume: 482300,
    bid: 11418.5,
    ask: 11421.0,
  },
  {
    id: 'eq-sunpharma',
    symbol: 'SUNPHARMA',
    name: 'Sun Pharmaceutical Industries Ltd.',
    exchange: 'NSE',
    isin: 'INE044A01036',
    sector: 'Pharmaceuticals',
    category: 'PHARMA',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 2184.0,
    lowerCircuit: 1456.0,
    marketCapCr: 438900,
    peRatio: 39.1,
    week52High: 1960.35,
    week52Low: 1208.6,
    description: 'India’s largest specialty and generic pharmaceutical company with global operations.',
    beginnerSummary: 'Makes prescription medicines and specialty treatments sold in India, US, and globally.',
    price: 1824.6,
    prevClose: 1796.3,
    open: 1802.0,
    high: 1831.5,
    low: 1798.0,
    vwap: 1817.4,
    volume: 2890400,
    bid: 1824.3,
    ask: 1824.75,
  },
  {
    id: 'eq-zomato',
    symbol: 'ETERNAL',
    name: 'Eternal Ltd. (Zomato)',
    exchange: 'NSE',
    isin: 'INE758T01015',
    sector: 'Consumer Internet',
    category: 'CONSUMER',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 312.0,
    lowerCircuit: 208.0,
    marketCapCr: 238500,
    peRatio: 210.4,
    week52High: 304.7,
    week52Low: 146.3,
    description: 'Consumer technology platform operating Zomato food delivery, Blinkit quick commerce, and Hyperpure.',
    beginnerSummary: 'Popular food delivery and 10-minute quick-commerce (Blinkit) company — affordable share price for beginners.',
    price: 261.4,
    prevClose: 254.1,
    open: 255.0,
    high: 263.8,
    low: 253.6,
    vwap: 259.2,
    volume: 42150000,
    bid: 261.3,
    ask: 261.45,
  },
  {
    id: 'eq-tatapower',
    symbol: 'TATAPOWER',
    name: 'Tata Power Company Ltd.',
    exchange: 'NSE',
    isin: 'INE245A01021',
    sector: 'Renewable & Power Utilities',
    category: 'ENERGY',
    lotSize: 1,
    tickSize: 0.05,
    upperCircuit: 492.0,
    lowerCircuit: 328.0,
    marketCapCr: 131400,
    peRatio: 32.7,
    week52High: 494.85,
    week52Low: 338.1,
    description: 'Integrated power utility expanding rapidly in solar, EV charging infrastructure, and rooftop renewables.',
    beginnerSummary: 'Generates and distributes electricity, with strong growth in solar energy and EV charging.',
    price: 411.8,
    prevClose: 416.5,
    open: 416.0,
    high: 418.2,
    low: 408.7,
    vwap: 412.6,
    volume: 13450000,
    bid: 411.7,
    ask: 411.85,
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateDeterministicHistory(instrument: Instrument, days: number): HistoricalCandle[] {
  let seed = hashString(instrument.symbol);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const candles: HistoricalCandle[] = [];
  const end = new Date('2026-12-06T00:00:00Z');
  // Work backwards from current simulated price so final candle matches instrument.price cleanly
  const closes: number[] = new Array(days);
  closes[days - 1] = instrument.price;

  for (let i = days - 2; i >= 0; i--) {
    const pctStep = (rand() - 0.492) * 0.024;
    closes[i] = Math.max(instrument.week52Low * 0.85, Number((closes[i + 1] / (1 + pctStep)).toFixed(2)));
  }

  for (let i = 0; i < days; i++) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - (days - 1 - i));
    const close = i === days - 1 ? instrument.price : closes[i];
    const prev = i === 0 ? close * 0.995 : closes[i - 1];
    const open = i === days - 1 ? instrument.open : Number((prev * (1 + (rand() - 0.5) * 0.008)).toFixed(2));
    const spread = Math.max(instrument.tickSize * 4, Math.abs(close - open) * 0.8 + close * 0.009 * rand());
    const high = i === days - 1 ? instrument.high : Number((Math.max(open, close) + spread * 0.6).toFixed(2));
    const low = i === days - 1 ? instrument.low : Number(Math.max(1, Math.min(open, close) - spread * 0.55).toFixed(2));
    const baseVol = instrument.volume > 0 ? instrument.volume : 500000;
    const volume = i === days - 1 ? baseVol : Math.round(baseVol * (0.65 + rand() * 0.8));

    candles.push({
      time: d.toISOString().slice(0, 10),
      open,
      high,
      low,
      close,
      volume,
    });
  }

  return candles;
}

export class DemoMarketProvider implements MarketDataProvider {
  readonly mode = 'SIMULATED' as const;
  readonly providerLabel = 'Simulated NSE/BSE Market Feed (Deterministic)';
  private instruments = DEMO_INSTRUMENTS;

  async searchInstruments(
    query: string,
    category: InstrumentCategory | 'ALL' = 'ALL',
  ): Promise<Instrument[]> {
    const q = query.trim().toLowerCase();
    return this.instruments.filter((inst) => {
      const catMatch = category === 'ALL' || inst.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        inst.symbol.toLowerCase().includes(q) ||
        inst.name.toLowerCase().includes(q) ||
        inst.sector.toLowerCase().includes(q)
      );
    });
  }

  async getInstrument(symbol: string): Promise<Instrument | undefined> {
    const norm = symbol.trim().toUpperCase();
    return this.instruments.find((i) => i.symbol.toUpperCase() === norm);
  }

  async getMarketSnapshot(): Promise<Instrument[]> {
    return this.instruments;
  }

  async getHistoricalPrices(
    symbol: string,
    range: '1D' | '1W' | '1M' | '3M' | '1Y',
  ): Promise<HistoricalCandle[]> {
    const inst = await this.getInstrument(symbol);
    if (!inst) return [];
    const daysMap = { '1D': 14, '1W': 21, '1M': 30, '3M': 90, '1Y': 250 };
    return generateDeterministicHistory(inst, daysMap[range]);
  }

  async getMarketDepth(symbol: string): Promise<MarketDepth | undefined> {
    const inst = await this.getInstrument(symbol);
    if (!inst || inst.isIndex) return undefined;
    const seed = hashString(inst.symbol);
    const bids = Array.from({ length: 5 }, (_, idx) => ({
      price: Number((inst.bid - idx * inst.tickSize * 2).toFixed(2)),
      quantity: 120 + ((seed >>> (idx * 3)) % 950),
      orders: 2 + ((seed >>> idx) % 14),
    }));
    const asks = Array.from({ length: 5 }, (_, idx) => ({
      price: Number((inst.ask + idx * inst.tickSize * 2).toFixed(2)),
      quantity: 110 + ((seed >>> (idx * 4 + 1)) % 920),
      orders: 2 + ((seed >>> (idx + 2)) % 12),
    }));
    return {
      symbol: inst.symbol,
      bids,
      asks,
      totalBidQty: bids.reduce((s, b) => s + b.quantity, 0),
      totalAskQty: asks.reduce((s, a) => s + a.quantity, 0),
      timestamp: new Date().toISOString(),
    };
  }

  async getMarketStatus(): Promise<{ status: MarketStatusState; label: string; isSimulated: boolean }> {
    return {
      status: 'OPEN',
      label: 'Simulated NSE Session Open',
      isSimulated: true,
    };
  }
}

/**
 * Adapter stub for authorized external market data feeds.
 * Requires server-side credentials and proxy configuration before activation.
 */
export class ExternalMarketProvider implements MarketDataProvider {
  readonly mode = 'EXTERNAL' as const;
  readonly providerLabel = 'External Market Feed Adapter (Unconfigured)';
  private readonly fallback = new DemoMarketProvider();

  async searchInstruments(query: string, category?: InstrumentCategory | 'ALL') {
    return this.fallback.searchInstruments(query, category);
  }
  async getInstrument(symbol: string) {
    return this.fallback.getInstrument(symbol);
  }
  async getMarketSnapshot() {
    return this.fallback.getMarketSnapshot();
  }
  async getHistoricalPrices(symbol: string, range: '1D' | '1W' | '1M' | '3M' | '1Y') {
    return this.fallback.getHistoricalPrices(symbol, range);
  }
  async getMarketDepth(symbol: string) {
    return this.fallback.getMarketDepth(symbol);
  }
  async getMarketStatus() {
    return {
      status: 'OPEN' as const,
      label: 'External Adapter Fallback (Simulated)',
      isSimulated: true,
    };
  }
}

const demoMarketProvider = new DemoMarketProvider();
const externalMarketProvider = new ExternalMarketProvider();

export function getMarketDataProvider(): MarketDataProvider {
  return import.meta.env.VITE_MARKET_PROVIDER_MODE === 'external'
    ? externalMarketProvider
    : demoMarketProvider;
}
