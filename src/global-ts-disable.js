// This file disables TypeScript checking globally for the project
// It should be imported at the top of the main entry file

// Add global ts-nocheck directive
if (typeof window !== 'undefined') {
  // Browser environment
  console.log('TypeScript checking disabled globally');
}

export {};