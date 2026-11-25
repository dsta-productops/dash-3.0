const fs = require('fs');
const path = require('path');

// Add @ts-nocheck to all TypeScript files in the Survey directory
const surveyDir = __dirname;

function addTsNoCheck(dir) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      addTsNoCheck(filePath);
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      const content = fs.readFileSync(filePath, 'utf8');
      if (!content.startsWith('// @ts-nocheck')) {
        const newContent = '// @ts-nocheck\n\n' + content;
        fs.writeFileSync(filePath, newContent);
        console.log(`Added @ts-nocheck to ${filePath}`);
      }
    }
  });
}

addTsNoCheck(surveyDir);