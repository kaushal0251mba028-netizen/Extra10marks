import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AIAdvisoryResult, DatasetProfile } from '../types/analytics.ts';
import { formatBytes, formatCategoryLabel, formatDataTypeLabel, formatNumber } from './formatters.ts';

function sanitizeFileStem(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

export function exportJsonReport(profile: DatasetProfile, advisory: AIAdvisoryResult | null): void {
  const payload = {
    reportTitle: 'AI-Powered Data Analytics Advisor Report',
    exportedAt: new Date().toISOString(),
    datasetProfile: profile,
    aiAdvisory: advisory,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileStem(profile.metadata.filename)}_analytics_report.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPdfReport(profile: DatasetProfile, advisory: AIAdvisoryResult | null): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const navy: [number, number, number] = [15, 23, 42];
  const darkBlue: [number, number, number] = [30, 58, 138];
  const slateText: [number, number, number] = [51, 65, 85];
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Header Banner
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('AI-Powered Data Analytics Advisor', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Dataset: ${profile.metadata.filename} (${profile.metadata.fileType.toUpperCase()})  |  Generated: ${new Date().toLocaleDateString('en-US')}`,
    margin,
    56,
  );
  if (advisory?.domainContext) {
    doc.text(`Domain Context: ${advisory.domainContext}`, margin, 72);
  }

  let cursorY = 112;

  const ensureSpace = (needed = 80) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (cursorY + needed > pageHeight - 40) {
      doc.addPage();
      cursorY = 44;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...darkBlue);
    doc.text(title, margin, cursorY);
    cursorY += 6;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, cursorY, pageWidth - margin, cursorY);
    cursorY += 14;
  };

  const addParagraph = (text: string, fontSize = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...slateText);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    ensureSpace(lines.length * 13 + 10);
    doc.text(lines, margin, cursorY);
    cursorY += lines.length * 12.5 + 8;
  };

  // 1. Overview
  addSectionHeading('1. Dataset Overview & Executive Summary');
  if (advisory?.executiveSummary) {
    addParagraph(advisory.executiveSummary);
  }
  if (advisory?.advisoryDisclaimer) {
    addParagraph(`Advisory Notice: ${advisory.advisoryDisclaimer}`, 8.5);
  }

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      [
        'File Size',
        formatBytes(profile.metadata.fileSize),
        'Total Rows',
        profile.metadata.rowCount.toLocaleString(),
      ],
      [
        'Total Columns',
        String(profile.metadata.columnCount),
        'Completeness',
        `${profile.completenessScore}%`,
      ],
      [
        'Duplicate Rows',
        `${profile.duplicateRowCount} (${profile.duplicateRowPct}%)`,
        'Constant Columns',
        String(profile.constantColumnCount),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: darkBlue, textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, textColor: slateText },
  });
  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  // 2. Dataset Profile
  addSectionHeading('2. Column Statistical Profile');
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    head: [['Column', 'Type', 'Missing', 'Unique', 'Mean / Top Value', 'Std Dev / Outliers']],
    body: profile.columns.map((c) => [
      c.name,
      formatDataTypeLabel(c.inferredType),
      `${c.missingCount} (${c.missingPct}%)`,
      String(c.uniqueCount),
      c.numericStats
        ? formatNumber(c.numericStats.mean)
        : c.topValues[0]
          ? `${c.topValues[0].value} (${c.topValues[0].pct}%)`
          : '—',
      c.numericStats
        ? `${formatNumber(c.numericStats.stdDev)} | ${c.numericStats.iqrOutlierCount} out.`
        : c.isConstant
          ? 'Constant'
          : '—',
    ]),
    theme: 'striped',
    headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8, textColor: slateText },
  });
  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

  // 3. Data Quality
  addSectionHeading('3. Data Quality Findings');
  if (profile.qualityIssues.length === 0) {
    addParagraph('No critical missingness, duplicate, or structural anomalies detected.');
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Severity', 'Column', 'Issue', 'Metric', 'Recommended Action']],
      body: profile.qualityIssues.slice(0, 20).map((issue) => [
        issue.severity.toUpperCase(),
        issue.column ?? 'Dataset',
        issue.title,
        issue.metric,
        issue.recommendedAction,
      ]),
      theme: 'striped',
      headStyles: { fillColor: darkBlue, textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 7.8, textColor: slateText },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;
  }

  if (advisory) {
    // 4. Preprocessing Recommendations
    addSectionHeading('4. Preprocessing Recommendations');
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Step', 'Category', 'Priority', 'Target Columns', 'Method & Rationale']],
      body: advisory.preprocessingRecommendations.map((p) => [
        String(p.stepOrder),
        formatCategoryLabel(p.category),
        p.priority.toUpperCase(),
        p.targetColumns.join(', '),
        `${p.method}: ${p.rationale}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 7.8, textColor: slateText },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

    // 5. Analytical Objectives & 6. Machine Learning Recommendations
    addSectionHeading('5 & 6. Analytical Objectives & Machine Learning Recommendations');
    for (const obj of advisory.analyticalObjectives) {
      ensureSpace(90);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...navy);
      doc.text(`${obj.title} (${formatCategoryLabel(obj.category)})`, margin, cursorY);
      cursorY += 13;
      addParagraph(
        `Question: ${obj.businessQuestion} | Target: ${obj.targetVariable ?? 'Unsupervised (None)'} | Inputs: ${obj.inputVariables.join(', ')}`,
        8.5,
      );

      autoTable(doc, {
        startY: cursorY,
        margin: { left: margin, right: margin },
        head: [['Rank', 'Algorithm', 'Score', 'Metrics', 'Suitability & Trade-offs']],
        body: obj.algorithms.map((a) => [
          `#${a.rank}${a.isBest ? ' (Best)' : ''}`,
          `${a.name} (${a.family})`,
          `${a.suitabilityScore}/100`,
          a.evaluationMetrics.join(', '),
          `${a.whySuitable} Pros: ${a.advantages.join('; ')}. Limits: ${a.limitations.join('; ')}.`,
        ]),
        theme: 'grid',
        headStyles: { fillColor: darkBlue, textColor: 255, fontSize: 8 },
        styles: { fontSize: 7.6, textColor: slateText },
      });
      cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
    }

    // 7. Statistical Techniques
    addSectionHeading('7. Recommended Statistical Techniques');
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Technique', 'Applicable Columns', 'Purpose', 'Expected Insight']],
      body: advisory.statisticalTechniques.map((s) => [
        `${s.technique} (${s.category})`,
        s.applicableColumns.join(', '),
        `${s.purpose} (Assumptions: ${s.assumptions})`,
        s.expectedInsight,
      ]),
      theme: 'striped',
      headStyles: { fillColor: navy, textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 7.8, textColor: slateText },
    });
    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;

    // 8. Business Applications
    addSectionHeading('8. Business Applications & Executive Impact');
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      head: [['Domain', 'Business Problem', 'Expected Outcomes & Benefits', 'Applications & Limitations']],
      body: advisory.businessApplications.map((b) => [
        `${b.domain} (${b.linkedObjective})`,
        b.businessProblem,
        `Outcomes: ${b.expectedOutcomes}. Benefits: ${b.managementBenefits}`,
        `Uses: ${b.practicalApplications.join('; ')}. Limits: ${b.limitations.join('; ')}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: darkBlue, textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 7.8, textColor: slateText },
    });
  }

  doc.save(`${sanitizeFileStem(profile.metadata.filename)}_analytics_report.pdf`);
}
