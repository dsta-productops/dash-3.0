
// This service generates downloadable templates and validates file data

interface AdditionalQuestionParam {
  id: string;
  metrics: string;
  scale?: number | null;
}

/**
 * Creates and triggers download of an Excel CSV template for survey data
 * @param testingType - The type of testing (prototype or system)
 * @param additionalQuestions - Optional additional question columns to append
 */
export function downloadTestResultsTemplate(
  testingType: 'prototype' | 'system',
  additionalQuestions?: AdditionalQuestionParam[]
): void {
  let headers: string[] = [];

  if (testingType === 'prototype') {
    headers = ['needs', 'easeOfUse', 'lookAndFeel', 'csat'];
  } else {
    headers = [
      'q1', 'q2', 'q3', 'q4', 'q5', 
      'q6', 'q7', 'q8', 'q9', 'q10', 
      'lookAndFeel', 'performance', 'needs', 'csat'
    ];
  }

  // Append additional question columns after feedback
  if (additionalQuestions && additionalQuestions.length > 0) {
    for (const q of additionalQuestions) {
      headers.push(q.metrics);
    }
  }

  const csvContent = headers.join(',') + '\n';
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${testingType}_testing_template.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parse CSV content into structured rows and columns
 */
function parseCSV(csvContent: string): string[][] {
  const lines = csvContent.trim().split(/\r?\n/);
  const results: string[][] = [];
  
  for (const line of lines) {
    const row: string[] = [];
    let cell = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"' && (i === 0 || line[i-1] !== '\\')) {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        row.push(cell.trim());
        cell = '';
      } else {
        cell += char;
      }
    }
    
    row.push(cell.trim());
    results.push(row);
  }
  
  return results;
}

// Known standard headers for each testing type
const PROTOTYPE_STANDARD_HEADERS = ['needs', 'easeofuse', 'lookandFeel', 'csat'];
const SYSTEM_STANDARD_HEADERS = ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','lookandFeel','performance','needs','csat'];

function getStandardHeaders(testingType: 'prototype' | 'system'): string[] {
  return testingType === 'prototype'
    ? ['needs', 'easeofuse', 'lookandFeel', 'csat']
    : ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','lookandFeel','performance','needs','csat'];
}

function isStandardHeader(header: string, testingType: 'prototype' | 'system'): boolean {
  const lc = header.toLowerCase();
  const standards = testingType === 'prototype'
    ? ['needs', 'easeofuse', 'lookandFeel', 'csat']
    : ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','lookandFeel','performance','needs','csat'];
  return standards.includes(lc);
}

/**
 * Validate CSV data based on testing type
 */
export function validateCSVData(
  csvContent: string, 
  testingType: 'prototype' | 'system',
  expectedAdditionalQuestions?: { metrics: string }[]
): {
  totalRecords: number;
  validRecords: number;
  hasErrors: boolean;
  errorMessages: string[];
} {
  const parsedData = parseCSV(csvContent);
  
  if (parsedData.length <= 1) {
    return { totalRecords: 0, validRecords: 0, hasErrors: false, errorMessages: [] };
  }
  
  const headers = parsedData[0].map(h => h.toLowerCase().trim());
  const dataRows = parsedData.slice(1).filter(row => row.some(cell => cell.trim() !== ''));
  const expectedExtraHeaders = (expectedAdditionalQuestions || [])
    .map(q => q.metrics.toLowerCase().trim())
    .filter(Boolean);
  const actualExtraHeaders = parsedData[0]
    .slice(requiredStandardColumnCount(testingType))
    .map(header => header.toLowerCase().trim())
    .filter(Boolean);
  
  const totalRecords = dataRows.length;
  let validRecords = totalRecords;
  const errorMessages: string[] = [];
  
  let requiredFields: string[] = [];
  let range1to5Fields: string[] = [];
  let range1to6Fields: string[] = [];
  
  if (testingType === 'prototype') {
    requiredFields = ['needs', 'easeOfUse', 'lookAndFeel', 'csat'];
    range1to6Fields = ['needs', 'easeOfUse', 'lookAndFeel', 'csat'];
  } else {
    requiredFields = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'lookAndFeel', 'performance', 'needs', 'csat'];
    range1to5Fields = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10']; 
    range1to6Fields = ['lookAndFeel', 'performance', 'needs', 'csat'];
  }
  
  for (const field of requiredFields) {
    if (!headers.includes(field.toLowerCase())) {
      errorMessages.push(`Required column "${field}" is missing from the file.`);
      validRecords = 0;
    }
  }

  const unexpectedExtraHeaders = actualExtraHeaders.filter(
    header => !expectedExtraHeaders.includes(header)
  );
  const missingExpectedExtraHeaders = expectedExtraHeaders.filter(
    header => !actualExtraHeaders.includes(header)
  );

  if (unexpectedExtraHeaders.length > 0) {
    errorMessages.push(
      `Unexpected additional question column(s): ${unexpectedExtraHeaders.join(', ')}.`
    );
  }

  if (missingExpectedExtraHeaders.length > 0) {
    errorMessages.push(
      `Missing selected additional question column(s): ${missingExpectedExtraHeaders.join(', ')}.`
    );
  }
  
  if (errorMessages.length > 0) {
    return { totalRecords, validRecords: 0, hasErrors: true, errorMessages };
  }
  
  // Validate each data row (only validate standard required columns, extra columns are optional)
  dataRows.forEach((row, rowIndex) => {
    const rowNum = rowIndex + 2;
    
    if (row.join('').trim() === '') {
      errorMessages.push(`Row ${rowNum}: Empty row detected.`);
      validRecords--;
      return;
    }
    
    // Only check that row has at least as many columns as the required standard headers
    const minCols = requiredFields.length;
    if (row.length < requiredFields.length) {
      errorMessages.push(`Row ${rowNum}: Row has fewer columns (${row.length}) than required (${requiredFields.length}).`);
      validRecords--;
      return;
    }
    
    let rowHasErrors = false;
    
    for (const field of range1to5Fields) {
      const fieldIndex = headers.indexOf(field.toLowerCase());
      if (fieldIndex === -1) continue;
      const cellValue = row[fieldIndex]?.trim() || '';
      
      if (!cellValue) {
        errorMessages.push(`Row ${rowIndex + 2}: Missing value for "${field}".`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
        continue;
      }
      
      const numValue = Number(cellValue);
      if (isNaN(numValue)) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for "${field}" must be a number, got "${cellValue}".`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      } else if (numValue < 1 || numValue > 5) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for "${field}" must be between 1-5, got ${numValue}.`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      }
    }
    
    for (const field of range1to6Fields) {
      const fieldIndex = headers.indexOf(field.toLowerCase());
      if (fieldIndex === -1) continue;
      const cellValue = row[fieldIndex]?.trim() || '';
      
      if (!cellValue) {
        errorMessages.push(`Row ${rowIndex + 2}: Missing value for "${field}".`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
        continue;
      }
      
      const numValue = Number(cellValue);
      if (isNaN(numValue)) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for "${field}" must be a number, got "${cellValue}".`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      } else if (numValue < 1 || numValue > 6) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for "${field}" must be between 1-6, got ${numValue}.`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      }
    }
    
    // Validate additional question columns (1-6 range)
    // Only validate columns that match the expected additional questions
    for (let colIdx = 0; colIdx < headers.length; colIdx++) {
      if (isStandardHeader(headers[colIdx], testingType)) continue;
      const colName = parsedData[0][colIdx]?.trim() || headers[colIdx];
      
      const cellValue = row[colIdx]?.trim() || '';
      
      if (!cellValue) continue; // extra columns are optional
      
      const numValue = Number(cellValue);
      if (isNaN(numValue)) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for additional question "${colName}" must be a number, got "${cellValue}".`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      } else if (numValue < 1 || numValue > 6) {
        errorMessages.push(`Row ${rowIndex + 2}: Value for additional question "${colName}" must be between 1-6, got ${numValue}.`);
        if (!rowHasErrors) { validRecords--; rowHasErrors = true; }
      }
    }
  });
  
  return {
    totalRecords,
    validRecords: Math.max(0, validRecords),
    hasErrors: errorMessages.length > 0,
    errorMessages
  };
}

/**
 * Downloads a validation report for the uploaded file
 */
export function downloadValidationResults(
  fileName: string, 
  errorMessages: string[], 
  fileContent: string, 
  testingType: 'prototype' | 'system'
): void {
  let reportContent = [
    'Validation Report',
    '----------------',
    `File Name: ${fileName}`,
    `Testing Type: ${testingType === 'prototype' ? 'Prototype Testing' : 'System Testing (SUS)'}`,
    `Validation Date: ${new Date().toLocaleString()}`,
    '',
    'Error Summary:',
    '-------------',
  ].join('\n');
  
  if (errorMessages.length === 0) {
    reportContent += '\nNo errors detected in the file.';
  } else {
    reportContent += `\nTotal errors found: ${errorMessages.length}\n`;
    reportContent += errorMessages.join('\n');
  }
  
  reportContent += '\n\n';
  reportContent += 'Original File Content with Error Annotations:';
  reportContent += '\n--------------------------------------------\n';
  
  if (fileContent) {
    const parsedData = parseCSV(fileContent);
    
    if (parsedData.length > 0) {
      const headers = parsedData[0];
      reportContent += headers.join(',') + ',notes\n';
      
      if (parsedData.length > 1) {
        const dataRows = parsedData.slice(1);
        
        dataRows.forEach((row, rowIndex) => {
          if (row.join('').trim() === '') {
            reportContent += ',,,,"Empty row"\n';
            return;
          }
          
          const rowErrors: string[] = [];
          const headerMap = headers.reduce((map, header, index) => {
            map[header.toLowerCase().trim()] = index;
            return map;
          }, {} as Record<string, number>);
          
          let range1to5Fields: string[] = [];
          let range1to6Fields: string[] = [];
          
          if (testingType === 'prototype') {
            range1to6Fields = ['needs', 'easeOfUse', 'lookAndFeel', 'csat'];
          } else {
            range1to5Fields = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10'];
            range1to6Fields = ['lookAndFeel', 'performance', 'needs', 'csat'];
          }
          
          for (const field of range1to5Fields) {
            const fieldIndex = headerMap[field.toLowerCase()];
            if (fieldIndex === undefined) continue;
            const value = fieldIndex < row.length ? row[fieldIndex].trim() : '';
            if (!value) {
              rowErrors.push(`Missing "${field}"`);
            } else {
              const numValue = Number(value);
              if (isNaN(numValue)) {
                rowErrors.push(`"${field}" not a number: "${value}"`);
              } else if (numValue < 1 || numValue > 5) {
                rowErrors.push(`"${field}" out of range (1-5): ${numValue}`);
              }
            }
          }
          
          for (const field of range1to6Fields) {
            const fieldIndex = headerMap[field.toLowerCase()];
            if (fieldIndex === undefined) continue;
            const value = fieldIndex < row.length ? row[fieldIndex].trim() : '';
            if (!value) {
              rowErrors.push(`Missing "${field}"`);
            } else {
              const numValue = Number(value);
              if (isNaN(numValue)) {
                rowErrors.push(`"${field}" not a number: "${value}"`);
              } else if (numValue < 1 || numValue > 6) {
                rowErrors.push(`"${field}" out of range (1-6): ${numValue}`);
              }
            }
          }
          
          if (rowErrors.length > 0) {
            reportContent += row.join(',') + `,"${rowErrors.join('; ')}"\n`;
          } else {
            reportContent += row.join(',') + ',OK\n';
          }
        });
      } else {
        reportContent += 'No data rows found in file (headers only).\n';
      }
    } else {
      reportContent += 'File appears to be empty.\n';
    }
  } else {
    reportContent += 'File content not available for detailed analysis.\n';
  }
  
  reportContent += '\nRecommendations:';
  reportContent += '\n---------------\n';
  
  if (errorMessages.length > 0) {
    reportContent += '1. Fix all errors listed in the Error Summary section.\n';
    
    if (testingType === 'system') {
      reportContent += '2. For System Testing:\n';
      reportContent += '   - Columns A-J (SUS questions) must contain numeric values between 1-5.\n';
      reportContent += '   - Columns K-M (lookAndFeel, performance, needs) must contain numeric values between 1-6.\n';
      reportContent += '   - Column N (csat) must contain numeric values between 1-6.\n';
      reportContent += '   - Any additional columns after csat are for custom questions and are optional.\n';
    } else {
      reportContent += '2. For Prototype Testing:\n';
      reportContent += '   - Columns A-C (needs, easeOfUse, lookAndFeel) must contain numeric values between 1-6.\n';
      reportContent += '   - Column D (csat) must contain numeric values between 1-6.\n';
      reportContent += '   - Any additional columns after csat are for custom questions and are optional.\n';
    }
    
    reportContent += '3. Make sure data starts from row 2 (immediately after headers) with one respondent per row.\n';
    reportContent += '4. Re-upload the corrected file to proceed.\n';
  } else {
    reportContent += 'The file passed all validation checks. No corrections needed.\n';
  }
  
  const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `validation_report_${fileName}.txt`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Function to process CSV data into metrics and individual responses
export const processCSVData = (csvContent: string, testingType: 'prototype' | 'system', expectedAdditionalQuestions?: { metrics: string }[]) => {
  if (!csvContent) {
    return {
      totalRecords: 0,
      validRecords: 0,
      errorMessages: ["No CSV content provided"],
      responses: []
    };
  }

  const rows = csvContent.split(/\r?\n/);
  if (rows.length <= 1) {
    return {
      totalRecords: 0,
      validRecords: 0,
      errorMessages: ["CSV contains only headers or is empty"],
      responses: []
    };
  }

  // Process header row - preserve original casing for extra columns
  const headers = rows[0].split(',').map(h => h.trim());
  
  const dataRows = rows.slice(1).filter(row => row.trim() !== '');
  
  const allowedExtraHeaders = expectedAdditionalQuestions?.map(q => q.metrics.trim()).filter(Boolean) || [];
  
  if (testingType === 'prototype') {
    return processPrototypeData(headers, dataRows, allowedExtraHeaders);
  } else {
    return processSystemData(headers, dataRows, allowedExtraHeaders);
  }
};

const requiredStandardColumnCount = (testingType: 'prototype' | 'system') => (
  testingType === 'prototype' ? 4 : 14
);

// Process prototype testing data
const processPrototypeData = (headers: string[], dataRows: string[], allowedExtraHeaders: string[]) => {
  let validRows = 0;
  const individualResponses: any[] = [];
  
  // Determine extra columns beyond the standard 4 (needs, easeOfUse, lookAndFeel, csat)
  const standardCount = 4;
  const extraHeaders = headers.slice(standardCount);
  
  for (const row of dataRows) {
    const columns = row.split(',');
    
    if (columns.length < 3) continue;
    
    const needs = parseFloat(columns[0]);
    const easeOfUse = parseFloat(columns[1]);
    const lookAndFeel = parseFloat(columns[2]);
    const csat = parseFloat(columns[3]);
    
    if (!isNaN(needs) && !isNaN(easeOfUse) && !isNaN(lookAndFeel)) {
      validRows++;
      
      const response: any = {
        needs: needs.toString(),
        easeOfUse: easeOfUse.toString(),
        lookAndFeel: lookAndFeel.toString(),
        csat: !isNaN(csat) ? csat.toString() : ''
      };
      
      // Parse extra columns - only include allowed ones
      for (let i = 0; i < extraHeaders.length; i++) {
        const colIndex = standardCount + i;
        const value = columns[colIndex]?.trim() || '';
        if (extraHeaders[i]) {
          // If allowedExtraHeaders is set, only include matching columns
          if (!allowedExtraHeaders.some(h => h.toLowerCase() === extraHeaders[i].toLowerCase())) {
            continue;
          }
          response[extraHeaders[i]] = value;
        }
      }
      
      individualResponses.push(response);
    }
  }
  
  return {
    totalRecords: dataRows.length,
    validRecords: validRows,
    testUsers: validRows,
    responses: individualResponses,
    rawData: dataRows
  };
};

// Process system testing data
const processSystemData = (headers: string[], dataRows: string[], allowedExtraHeaders: string[]) => {
  let validRows = 0;
  const individualResponses: any[] = [];
  
  // Standard system columns: q1-q10, lookAndFeel, performance, needs, csat = 14
  const standardCount = 14;
  const extraHeaders = headers.slice(standardCount);
  
  for (const row of dataRows) {
    const columns = row.split(',');
    
    if (columns.length < 14) continue;
    
    const susResponses = columns.slice(0, 10).map(val => parseFloat(val));
    
    if (susResponses.every(val => !isNaN(val))) {
      validRows++;
      
      const lookAndFeel = parseFloat(columns[10]);
      const performance = parseFloat(columns[11]);
      const needs = parseFloat(columns[12]);
      const csat = parseFloat(columns[13]);
      
      const response: any = {
        q1: susResponses[0].toString(),
        q2: susResponses[1].toString(),
        q3: susResponses[2].toString(),
        q4: susResponses[3].toString(),
        q5: susResponses[4].toString(),
        q6: susResponses[5].toString(),
        q7: susResponses[6].toString(),
        q8: susResponses[7].toString(),
        q9: susResponses[8].toString(),
        q10: susResponses[9].toString(),
        lookAndFeel: !isNaN(lookAndFeel) ? lookAndFeel.toString() : '',
        performance: !isNaN(performance) ? performance.toString() : '',
        needs: !isNaN(needs) ? needs.toString() : '',
        csat: !isNaN(csat) ? csat.toString() : ''
      };
      
      // Parse extra columns - only include allowed ones
      for (let i = 0; i < extraHeaders.length; i++) {
        const colIndex = standardCount + i;
        const value = columns[colIndex]?.trim() || '';
        if (extraHeaders[i]) {
          // If allowedExtraHeaders is set, only include matching columns
          if (!allowedExtraHeaders.some(h => h.toLowerCase() === extraHeaders[i].toLowerCase())) {
            continue;
          }
          response[extraHeaders[i]] = value;
        }
      }
      
      individualResponses.push(response);
    }
  }
  
  return {
    totalRecords: dataRows.length,
    validRecords: validRows,
    testUsers: validRows,
    responses: individualResponses,
    rawData: dataRows
  };
};
