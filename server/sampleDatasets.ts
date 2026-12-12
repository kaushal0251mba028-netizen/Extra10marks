import * as XLSX from 'xlsx';
import type { SampleDatasetInfo } from '../src/types/analytics.ts';

export const SAMPLE_DATASETS_INFO: SampleDatasetInfo[] = [
  {
    id: 'telecom-churn',
    name: 'Telecom Customer Churn',
    filename: 'telecom_customer_churn.csv',
    format: 'csv',
    description: 'Subscriber tenure, billing charges, contract types, support tickets, and churn outcomes with realistic missingness.',
    rows: 120,
    columns: 11,
  },
  {
    id: 'supply-chain-xlsx',
    name: 'Supply Chain & Inventory Logistics',
    filename: 'supply_chain_inventory_logistics.xlsx',
    format: 'xlsx',
    description: 'Excel workbook tracking warehouse stock levels, supplier lead times, unit costs, demand units, and backorder events.',
    rows: 120,
    columns: 11,
  },
  {
    id: 'credit-risk-csv',
    name: 'Consumer Credit & Loan Risk',
    filename: 'credit_loan_risk_portfolio.csv',
    format: 'csv',
    description: 'Loan applications with annual income, debt-to-income ratio, FICO score, loan amount, purpose, and default indicators.',
    rows: 120,
    columns: 10,
  },
];

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function generateTelecomChurnCsv(): Buffer {
  const rand = deterministicRand(42);
  const headers = [
    'customer_id',
    'tenure_months',
    'monthly_charges',
    'total_charges',
    'contract_type',
    'payment_method',
    'internet_service',
    'support_tickets',
    'senior_citizen',
    'service_tier_region',
    'churned',
  ];
  const contracts = ['Month-to-month', 'One year', 'Two year'];
  const payments = ['Electronic check', 'Mailed check', 'Bank transfer', 'Credit card'];
  const internet = ['Fiber optic', 'DSL', 'No'];

  const lines = [headers.join(',')];
  for (let i = 1; i <= 120; i++) {
    const id = `CUST-${String(1000 + i)}`;
    const contract = contracts[Math.floor(rand() * contracts.length)];
    const tenure =
      contract === 'Month-to-month'
        ? Math.floor(1 + rand() * 30)
        : contract === 'One year'
          ? Math.floor(10 + rand() * 45)
          : Math.floor(24 + rand() * 48);

    const net = internet[Math.floor(rand() * internet.length)];
    const baseCharge = net === 'Fiber optic' ? 78 : net === 'DSL' ? 52 : 24;
    let monthly = Math.round((baseCharge + rand() * 38) * 100) / 100;
    // Inject 3 realistic outliers
    if (i === 17 || i === 64 || i === 103) monthly = Math.round((195 + rand() * 55) * 100) / 100;

    // Inject ~5% missing total_charges
    const total =
      i % 21 === 0 ? '' : String(Math.round((tenure * monthly + (rand() - 0.5) * 30) * 100) / 100);

    // Inject casing inconsistency in contract_type occasionally
    const contractOut = i === 12 ? 'month-to-month' : i === 45 ? ' One year ' : contract;
    const payment = i % 29 === 0 ? 'NA' : payments[Math.floor(rand() * payments.length)];
    const tickets = Math.floor(rand() * (contract === 'Month-to-month' ? 6 : 3));
    const senior = rand() < 0.18 ? 'Yes' : 'No';
    const regionConstant = 'North America'; // Constant column for profiler detection

    const churnProb =
      (contract === 'Month-to-month' ? 0.42 : 0.08) +
      (tickets >= 3 ? 0.25 : 0) +
      (tenure < 12 ? 0.15 : -0.1);
    const churned = rand() < churnProb ? 1 : 0;

    lines.push(
      [
        id,
        tenure,
        monthly,
        total,
        `"${contractOut}"`,
        payment,
        net,
        tickets,
        senior,
        regionConstant,
        churned,
      ].join(','),
    );
  }
  // Add 2 exact duplicate rows for quality testing
  lines.push(lines[5]);
  lines.push(lines[18]);

  return Buffer.from(lines.join('\n'), 'utf8');
}

function generateSupplyChainWorkbook(): Buffer {
  const rand = deterministicRand(1337);
  const warehouses = ['WH-East', 'WH-Central', 'WH-West', 'WH-South'];
  const categories = ['Electronics', 'Industrial', 'Packaging', 'Cold-Chain'];
  const suppliers = ['ApexLogistics', 'GlobalFreight', 'NordicSupply', 'PrimeHub'];

  const rows: Record<string, string | number | null>[] = [];
  const startDate = new Date('2025-01-05').getTime();

  for (let i = 0; i < 120; i++) {
    const dt = new Date(startDate + i * 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const wh = warehouses[Math.floor(rand() * warehouses.length)];
    const cat = categories[Math.floor(rand() * categories.length)];
    const sup = suppliers[Math.floor(rand() * suppliers.length)];
    const unitCost = Math.round((12 + rand() * 185) * 100) / 100;
    const demand = Math.floor(40 + rand() * 340 + (cat === 'Packaging' ? 120 : 0));
    let leadTime = Math.floor(2 + rand() * 14 + (sup === 'GlobalFreight' ? 5 : 0));
    if (i === 22 || i === 88) leadTime = 42 + Math.floor(rand() * 12); // outlier
    const stockLevel = Math.max(0, Math.floor(demand * (0.6 + rand() * 1.1)));
    const reorderPoint = Math.floor(demand * 0.85);
    const defectRate = i % 19 === 0 ? null : Math.round(rand() * 0.065 * 10000) / 10000;
    const backorder = stockLevel < demand && leadTime > 9 ? 1 : 0;

    rows.push({
      shipment_id: `SHP-${5000 + i}`,
      order_date: dt,
      warehouse: wh,
      sku_category: cat,
      supplier: sup,
      unit_cost_usd: unitCost,
      weekly_demand_units: demand,
      stock_on_hand: stockLevel,
      reorder_point: reorderPoint,
      supplier_lead_days: leadTime,
      defect_rate: defectRate,
      backorder_risk: backorder,
    });
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['Note', 'Details'],
    ['Workbook', 'Supply Chain & Inventory Logistics Sample'],
    ['Records', 120],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory_Log');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Metadata');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

function generateCreditRiskCsv(): Buffer {
  const rand = deterministicRand(9001);
  const headers = [
    'applicant_id',
    'application_date',
    'annual_income',
    'loan_amount',
    'interest_rate_pct',
    'credit_score',
    'debt_to_income',
    'employment_years',
    'loan_purpose',
    'default_flag',
  ];
  const purposes = ['Debt Consolidation', 'Home Improvement', 'Small Business', 'Auto', 'Medical'];
  const start = new Date('2025-02-01').getTime();
  const lines = [headers.join(',')];

  for (let i = 1; i <= 120; i++) {
    const id = `LN-${8000 + i}`;
    const dt = new Date(start + i * 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    let income = Math.round(28000 + rand() * 145000);
    if (i === 14 || i === 77) income = 480000 + Math.round(rand() * 120000); // outlier
    const creditScore = Math.min(850, Math.max(480, Math.round(540 + (income / 180000) * 140 + rand() * 150)));
    const dti = Math.round((8 + rand() * 34 - (creditScore - 600) * 0.03) * 100) / 100;
    const loanAmt = Math.round((4000 + rand() * 38000) / 100) * 100;
    const rate = Math.round((24 - ((creditScore - 480) / 370) * 16 + rand() * 2) * 100) / 100;
    const empYears = i % 16 === 0 ? '' : Math.round(rand() * 22 * 10) / 10;
    const purpose = purposes[Math.floor(rand() * purposes.length)];

    const riskScore =
      (creditScore < 620 ? 0.45 : 0.08) + (dti > 28 ? 0.25 : 0) + (loanAmt / income > 0.45 ? 0.2 : 0);
    const defaultFlag = rand() < riskScore ? 1 : 0;

    lines.push([id, dt, income, loanAmt, rate, creditScore, dti, empYears, `"${purpose}"`, defaultFlag].join(','));
  }

  return Buffer.from(lines.join('\n'), 'utf8');
}

export function getSampleDatasetBuffer(id: string): {
  buffer: Buffer;
  filename: string;
} | null {
  if (id === 'telecom-churn') {
    return { buffer: generateTelecomChurnCsv(), filename: 'telecom_customer_churn.csv' };
  }
  if (id === 'supply-chain-xlsx') {
    return { buffer: generateSupplyChainWorkbook(), filename: 'supply_chain_inventory_logistics.xlsx' };
  }
  if (id === 'credit-risk-csv') {
    return { buffer: generateCreditRiskCsv(), filename: 'credit_loan_risk_portfolio.csv' };
  }
  return null;
}
