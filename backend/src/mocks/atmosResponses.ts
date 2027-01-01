import * as XLSX from 'xlsx';

export const loginPageHtml = `<!DOCTYPE html>
<html>
<body>
<form action="/accountcenter/logon/authenticate.html" method="post">
  <input type="hidden" name="csrfToken" value="abc123" />
  <input type="text" name="username" />
  <input type="password" name="password" />
</form>
</body>
</html>`;

export const usageLandingHtml = `<!DOCTYPE html>
<html><body><h1>Usage History</h1></body></html>`;

export function buildMonthlyXlsBuffer(): Buffer {
  const rows = [
    {
      Consumption: 42.5,
      'Charge Date': new Date(Date.UTC(2026, 3, 15)),
      'Billing Month': 'April 2026',
      'Meter Read Date': '2026-04-14',
      'Avg Temp': 62,
    },
    {
      Consumption: 18.2,
      'Charge Date': new Date(Date.UTC(2026, 4, 16)),
      'Billing Month': 'May 2026',
      'Meter Read Date': '2026-05-15',
      'Avg Temp': 71,
    },
    {
      Consumption: 9.8,
      'Charge Date': new Date(Date.UTC(2026, 5, 14)),
      'Billing Month': 'June 2026',
      'Meter Read Date': '2026-06-13',
      'Avg Temp': 82,
    },
  ];

  const sheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Monthly');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xls' }) as Buffer;
}

/** Recent real-world Charge Dates: Sep–Dec 2026. */
export function buildRecentMonthlyXlsBuffer(): Buffer {
  const rows = [
    {
      Consumption: 5,
      'Charge Date': new Date(Date.UTC(2026, 8, 25)),
      'Billing Month': 'September 2026',
    },
    {
      Consumption: 8,
      'Charge Date': new Date(Date.UTC(2026, 9, 26)),
      'Billing Month': 'October 2026',
    },
    {
      Consumption: 11,
      'Charge Date': new Date(Date.UTC(2026, 10, 23)),
      'Billing Month': 'November 2026',
    },
    {
      Consumption: 75,
      'Charge Date': new Date(Date.UTC(2026, 11, 29)),
      'Billing Month': 'December 2026',
    },
  ];

  const sheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Monthly');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xls' }) as Buffer;
}

/**
 * BillingHistoryTable uses Due Date + Total Amount Due.
 * PaymentHistoryTable is adjacent noise that must not be treated as bills.
 */
export const billingHistoryHtml = `<!DOCTYPE html>
<html><body>
<table id="BillingHistoryTable">
  <thead>
    <tr>
      <th>Due Date</th>
      <th>Total Amount Due</th>
      <th></th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>04/30/2026</td>
      <td>$87.42</td>
      <td><a href="#">View Bill</a></td>
    </tr>
    <tr>
      <td>05/31/2026</td>
      <td>$52.18</td>
      <td><a href="#">View Bill</a></td>
    </tr>
    <tr>
      <td>06/29/2026</td>
      <td>$38.95</td>
      <td><a href="#">View Bill</a></td>
    </tr>
  </tbody>
</table>
<table id="PaymentHistoryTable">
  <tr>
    <td>06/01/2026</td>
    <td>$87.42</td>
    <td>Payment</td>
  </tr>
  <tr>
    <td>07/02/2026</td>
    <td>$999.99</td>
    <td>Payment</td>
  </tr>
</table>
</body></html>`;

/** Portal-shaped fixture for the verified Sep–Dec 2026 bills. */
export const recentBillingHistoryHtml = `<!DOCTYPE html>
<html><body>
<table id="BillingHistoryTable">
  <thead>
    <tr><th>Due Date</th><th>Total Amount Due</th><th></th></tr>
  </thead>
  <tbody>
    <tr>
      <td>10/12/2026</td>
      <td>$49.58</td>
      <td><a href="#">View Bill</a></td>
    </tr>
    <tr>
      <td>11/10/2026</td>
      <td>$55.06</td>
      <td><a href="#">View Bill</a></td>
    </tr>
    <tr>
      <td>12/08/2026</td>
      <td>$67.25</td>
      <td><a href="#">View Bill</a></td>
    </tr>
    <tr>
      <td>01/13/2027</td>
      <td>$184.95</td>
      <td><a href="#">View Bill</a></td>
    </tr>
  </tbody>
</table>
<table id="PaymentHistoryTable">
  <tr><td>12/10/2026</td><td>$67.25</td><td>Payment</td></tr>
  <tr><td>01/05/2027</td><td>$184.95</td><td>Payment</td></tr>
</table>
</body></html>`;

export const loginErrorHtml = `<!DOCTYPE html>
<html><body><input type="password" name="password" />invalid password</body></html>`;
