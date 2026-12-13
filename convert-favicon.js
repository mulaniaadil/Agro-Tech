import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

// Check if ImageMagick is installed
try {
  execSync('convert -version', { stdio: 'ignore' });
  console.log('Using ImageMagick to convert SVG to ICO...');
  
  // Convert SVG to ICO using ImageMagick
  try {
    execSync('convert -background transparent public/favicon.svg -define icon:auto-resize=16,32,48,64 public/favicon.ico');
    console.log('Conversion successful! favicon.ico created.');
  } catch (error) {
    console.error('Error converting SVG to ICO:', error.message);
    // Fallback: Just copy the SVG as is
    console.log('Using SVG favicon only.');
  }
} catch (error) {
  console.log('ImageMagick not found. Using SVG favicon only.');
  console.log('For better browser compatibility, consider installing ImageMagick');
  console.log('or manually converting the SVG to ICO using an online converter.');
}