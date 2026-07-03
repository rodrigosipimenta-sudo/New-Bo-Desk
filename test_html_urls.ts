import * as fs from 'fs';

function run() {
  const html = fs.readFileSync('onedrive_page.html', 'utf8');
  console.log("Searching for URL patterns or API endpoints in onedrive_page.html...");

  // Match URLs inside the HTML that could be API calls
  const urlRegex = /https?:\/\/[a-zA-Z0-9.\-_]+\.live\.com\/[a-zA-Z0-9.\-_/?=&!%]+/gi;
  const matches = html.match(urlRegex) || [];
  console.log(`Found ${matches.length} live.com URLs.`);
  const uniqueMatches = Array.from(new Set(matches));
  console.log("Unique live.com URLs:");
  uniqueMatches.forEach(u => {
    if (u.includes('api') || u.includes('skyapi') || u.includes('share') || u.includes('items')) {
      console.log(`- ${u}`);
    }
  });

  const onedriveUrls = html.match(/https?:\/\/[a-zA-Z0-9.\-_]+\.onedrive\.[a-zA-Z0-9.\-_/?=&!%]+/gi) || [];
  console.log(`\nFound ${onedriveUrls.length} onedrive URLs.`);
  Array.from(new Set(onedriveUrls)).forEach(u => {
    console.log(`- ${u}`);
  });
}

run();
