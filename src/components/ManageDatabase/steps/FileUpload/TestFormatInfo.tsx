
import React from "react";

interface TestFormatInfoProps {
  testingType: 'prototype' | 'system';
}

const TestFormatInfo: React.FC<TestFormatInfoProps> = ({ testingType }) => {
  return (
    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
      <p className="text-blue-700 text-sm font-medium mb-1">
        {testingType === 'prototype' ? 'Prototype Testing Format:' : 'System Testing Format:'}
      </p>
      {testingType === 'prototype' ? (
        <ul className="text-blue-700 text-sm list-disc pl-5">
          <li>Columns A-C (needs, ease of use, look and feel) must contain numeric values between 1-6</li>
          <li>Column D (CSAT) must contain numeric values between 1-6</li>
          <li>Additional question columns (if selected) appear after CSAT and are optional</li>
        </ul>
      ) : (
        <ul className="text-blue-700 text-sm list-disc pl-5">
          <li>Columns A-J (SUS questions) must contain numeric values between 1-5</li>
          <li>Columns K-M (look and feel, performance, needs) must contain numeric values between 1-6</li>
          <li>Column N (CSAT) must contain numeric values between 1-6</li>
          <li>Additional question columns (if selected) appear after CSAT and are optional</li>
        </ul>
      )}
    </div>
  );
};

export default TestFormatInfo;
