const { google } = require('googleapis');
const { addToCEOQueue, isCEOInQueue } = require('./database');

// Google Sheets API setup
const auth = new google.auth.GoogleAuth({
  credentials: {
    type: "service_account",
    project_id: "storied-chariot-468900-j7",
    private_key_id: "2f4d51c5379d2d3f640957bbfc8a0327c91740fc",
    private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDO13HtGkgHSx34\nG0e1pkGZwwf5hrtOJEikJ9YF7jNjGhgRiC2TY9nSlZGBvmhsEgyEm/stTMNFThmF\nXZARo854kIqxE8QYoUJZ9rYGrwlkgZcxSFF5XhM+Myku7XK/yWZuvZaIRpE1YHWN\nks3dX7B1YiNUsraqo3OXr1SG8HaTMfgef1i1ZlnaT3FydrPKsdyCDEvhoTCGTwa4\nZLNd5C44fR+qz3GrpU3B9lTCxb/nLXMbJ12kbIMNPpWLamXa7uefvC5n4lgz8/Ig\nHjEKGBS7shhAdztCXGcUKXHSaTOgqhvUGPHWmoY0Ki6hiQblfpKxy0jco67Dh1+I\nh1RPYCxrAgMBAAECggEADGeP9d0+oUQC/xnRD3bHYQujkyEJDfhPwZsrUwhkXTbN\nEg1tq5+FtQMH9T+luYgiPLhctEHHRYUX3g9XZYdtCX6kTVcByqGufgC1YpSQEU6o\nR5SuYNigeiQiqHrQXT9x0jBdMmexAQImP/WkPPjRIf5fCg78X3gVUEJ75Op6N1I1\n2Tilo6TGK/a+mOBmq5Vl8Z0AqZvvNed1b7vVg1MGPXtCpfIyfA5rVxJ+VZrbRSj/\n6XTtYOskKMDzqKKaWQtCFH19ORko2zQOS5jN+GVf6DICArYfgIRoQPqa/eieFXXy\nGXwzm2jdnYU5Un7P5be5bLIhkHb1ungAYn2AWjck+QKBgQD2t1nGoWYS+t/ZpAaM\noXnsRFSqW2/DIcRbIF0+ysVgn0ZxZT6zLwd3XFvh4NTND/6i1xoc8aURPR0x1hi0\nUncVT+zhGP/SlyViNYnVcKF1lzxNayFRdFrgwFS3wdEDf+b5rTEWcbNnrHGSNSe+\nWjXy1qSArC56RWOzh+z6ricDXwKBgQDWn/oR5XfanV+TqZgF5mhoU5WRw+bRFKSu\nHx88Lf8nibNiDQ99RU1ONlOZdRxhMusBAAS7GJJxGnaaFDmCDSaczzKFOGkHCF8K\nkLseiKLfIedaBGArPqw2qiSrnWs5WaqE/3rQ47BRX//maaK3x+ex9TDW09MB/FKD\nWSDGrumedQKBgQCPZgqcVPtLVN3/VkMoQkLnfN/pFLRlKp9CiBEqihknC+yZxEsp\nQtCII/qT02Zcuks6wuO+pwVWe7sYWGSLitMEZCw+uZUYBhoIdy3iDVELVBgMt5Pq\nEEMyFxgmplSiQBk0TeIWNYgdXjG01YiAL1bkCrYaw/lPwD0vAHZRTiAG6QKBgEAG\n45Q5L4MxVZT4kBiafuU4ojMlDROso+Ap+qh6VFcYNkJ3APrvFLvTaycpj7jTdtYK\nil7CWtWQ/nbCt9E7WRyIl1q01Gg7sBa3zIq0WlpUg+8PxRzBiqCYK25i/NzUChG5\nIYt1kWEFUZMMSnWnFlC5g8Ni190MyBTVHvkGrz0NAoGBALJBXj2zaCbSZXTNeGb3\nnWkzq/Ih9nEjHsXGndlAZjAA1iwHkZylU+9GOfABClLK82pZPsMJqFHraeZV8oiB\nfI4VDhNHnew/jsAi4woBbdUpd/ypqBysqfAtBxwSe484aDfxHP4wdwD2+USzm8V1\nXsRdbXMGOC+tsVWJ2wY862Lu\n-----END PRIVATE KEY-----\n",
    client_email: "ceo-finder@storied-chariot-468900-j7.iam.gserviceaccount.com",
    client_id: "116642998608674645799",
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: "https://www.googleapis.com/robot/v1/metadata/x509/ceo-finder%40storied-chariot-468900-j7.iam.gserviceaccount.com"
  },
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly', 'https://www.googleapis.com/auth/spreadsheets']
});

const sheets = google.sheets({ version: 'v4', auth });

// List of Google Sheets to scan (you'll need to add your sheet IDs here)
const SHEET_IDS = [
  // Add your Google Sheets IDs here
  '1FYEby6K1aI9LafHdeKt0r4aBnl1wRgyItB-W5VzzoWs', // Your main sheet from the Python script
  // Add more sheet IDs as needed
  // Example: '1abc123def456ghi789jkl012mno345pqr678stu901vwx234yz',
];

// Scan all Google Sheets for NOT_FOUND CEOs
async function scanAllSheetsForNotFoundCEOs() {
  console.log('🔍 Starting scan of all Google Sheets...');
  
  let totalScanned = 0;
  let newNotFoundCEOs = 0;
  
  for (const sheetId of SHEET_IDS) {
    try {
      console.log(`📊 Scanning sheet: ${sheetId}`);
      
      // Get sheet metadata
      const sheetInfo = await sheets.spreadsheets.get({
        spreadsheetId: sheetId
      });
      
      const sheetName = sheetInfo.data.properties.title;
      console.log(`📋 Sheet name: ${sheetName}`);
      
      // Get all data from the sheet
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: sheetId,
        range: 'A:Z' // Get all columns
      });
      
      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        console.log(`⚠️ No data found in sheet: ${sheetName}`);
        continue;
      }
      
      // Assume first row is headers
      const headers = rows[0];
      const dataRows = rows.slice(1);
      
      // Find CEO_Name column index
      const ceoNameIndex = headers.findIndex(header => 
        header.toLowerCase().includes('ceo') && header.toLowerCase().includes('name')
      );
      
      // Find Company column index
      const companyIndex = headers.findIndex(header => 
        header.toLowerCase().includes('company')
      );
      
      // Find Full_Name column index
      const fullNameIndex = headers.findIndex(header => 
        header.toLowerCase().includes('full') && header.toLowerCase().includes('name')
      );
      
      // Find Domain column index (this is the email domain we should use)
      const domainIndex = headers.findIndex(header => 
        header.toLowerCase().includes('domain')
      );
      
      if (ceoNameIndex === -1) {
        console.log(`⚠️ CEO_Name column not found in sheet: ${sheetName}`);
        continue;
      }
      
      console.log(`📊 Found ${dataRows.length} rows in ${sheetName}`);
      totalScanned += dataRows.length;
      
      // Process each row
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const rowNumber = i + 2; // +2 because we skipped header row and sheets are 1-indexed
        
        const ceoName = row[ceoNameIndex]?.toString().trim();
        const company = row[companyIndex]?.toString().trim();
        const fullName = row[fullNameIndex]?.toString().trim();
        const domain = row[domainIndex]?.toString().trim();
        
        // Check if CEO name is NOT_FOUND
        if (ceoName === 'NOT_FOUND' && domain && fullName) {
          console.log(`🎯 Found NOT_FOUND CEO: ${domain} (${fullName})`);
          
          // Check if this CEO is already in our queue (use domain as key)
          const alreadyInQueue = await isCEOInQueue(sheetId, domain, fullName);
          
          if (!alreadyInQueue) {
            // Add to CEO queue
            await addToCEOQueue({
              sheetId: sheetId,
              sheetName: sheetName,
              company: company || '',
              fullName: fullName,
              domain: domain,
              rowNumber: rowNumber,
              status: 'pending'
            });
            
            newNotFoundCEOs++;
            console.log(`✅ Added to queue: ${domain} - ${fullName}`);
          } else {
            console.log(`⏭️ Already in queue: ${domain} - ${fullName}`);
          }
        }
      }
      
    } catch (error) {
      console.error(`❌ Error scanning sheet ${sheetId}:`, error.message);
    }
  }
  
  console.log(`🎉 Scan complete! Scanned ${totalScanned} rows, found ${newNotFoundCEOs} new NOT_FOUND CEOs`);
  
  return {
    totalScanned,
    newNotFoundCEOs,
    sheetsScanned: SHEET_IDS.length
  };
}

// Update CEO name in Google Sheets
async function updateCEOInSheet(sheetId, rowNumber, ceoName) {
  try {
    console.log(`📝 Updating CEO name in sheet ${sheetId}, row ${rowNumber}: ${ceoName}`);
    
    // Find CEO_Name column
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: '1:1' // Get headers
    });
    
    const headers = response.data.values[0];
    const ceoNameIndex = headers.findIndex(header => 
      header.toLowerCase().includes('ceo') && header.toLowerCase().includes('name')
    );
    
    if (ceoNameIndex === -1) {
      throw new Error('CEO_Name column not found');
    }
    
    // Convert to A1 notation (e.g., C5 for column C, row 5)
    const columnLetter = String.fromCharCode(65 + ceoNameIndex); // A=65, B=66, etc.
    const range = `${columnLetter}${rowNumber}`;
    
    // Update the cell
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: range,
      valueInputOption: 'RAW',
      resource: {
        values: [[ceoName]]
      }
    });
    
    console.log(`✅ Successfully updated CEO name: ${ceoName}`);
    return true;
    
  } catch (error) {
    console.error(`❌ Error updating CEO name:`, error.message);
    return false;
  }
}

module.exports = {
  scanAllSheetsForNotFoundCEOs,
  updateCEOInSheet
};
