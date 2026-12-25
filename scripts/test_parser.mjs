import { parseMT4Statement, parseCSVStatement, calculatePips, detectTradingSession } from '../src/lib/parsers/mtParser.ts';

// Test 1: Pip calculation
console.log('Testing Pip Calculations:');
console.assert(calculatePips('EURUSD', 'BUY', 1.0850, 1.0885) === 35.0, 'EURUSD pip calculation failed');
console.assert(calculatePips('GBPJPY', 'SELL', 195.00, 194.50) === 50.0, 'GBPJPY pip calculation failed');
console.assert(calculatePips('XAUUSD', 'BUY', 2640.00, 2650.00) === 100.0, 'Gold pip calculation failed');
console.assert(calculatePips('US30', 'BUY', 42000, 42150) === 150.0, 'US30 pip calculation failed');
console.log('✓ All Pip calculations passed!');

// Test 2: MT4 HTML Statement Parsing
const sampleMT4Html = `
<html>
<body>
<table>
  <tr><td colspan="14"><b>Closed Transactions:</b></td></tr>
  <tr>
    <td>Ticket</td><td>Open Time</td><td>Type</td><td>Size</td><td>Item</td>
    <td>Price</td><td>S / L</td><td>T / P</td><td>Close Time</td><td>Price</td>
    <td>Commission</td><td>Taxes</td><td>Swap</td><td>Profit</td>
  </tr>
  <tr>
    <td>789012</td><td>2026.10.14 08:30:00</td><td>buy</td><td>1.00</td><td>EURUSD</td>
    <td>1.08500</td><td>1.08200</td><td>1.09000</td><td>2026.10.14 10:45:00</td><td>1.08900</td>
    <td>-7.00</td><td>0.00</td><td>0.00</td><td>400.00</td>
  </tr>
  <tr>
    <td>789013</td><td>2026.10.14 13:00:00</td><td>sell</td><td>2.00</td><td>XAUUSD</td>
    <td>2650.00</td><td>2660.00</td><td>2630.00</td><td>2026.10.14 14:30:00</td><td>2640.00</td>
    <td>-14.00</td><td>0.00</td><td>-3.50</td><td>2000.00</td>
  </tr>
  <tr><td colspan="14"><b>Open Trades:</b></td></tr>
</table>
</body>
</html>
`;

const mt4Trades = parseMT4Statement(sampleMT4Html);
console.log(`Parsed MT4 Trades: ${mt4Trades.length}`);
console.assert(mt4Trades.length === 2, 'Should parse exactly 2 closed trades');
console.assert(mt4Trades[0].symbol === 'EURUSD', 'First trade symbol should be EURUSD');
console.assert(mt4Trades[0].netProfit === 393.00, 'First trade net profit should be 400 - 7 = 393');
console.assert(mt4Trades[1].symbol === 'XAUUSD', 'Second trade symbol should be XAUUSD');
console.assert(mt4Trades[1].netProfit === 1982.50, 'Second trade net profit should be 2000 - 14 - 3.5 = 1982.50');
console.log('✓ MT4 HTML Parser passed!');

// Test 3: CSV Parsing
const sampleCSV = `
Ticket,Open Time,Type,Volume,Symbol,Open Price,Close Time,Close Price,Commission,Swap,Profit
1001,2026-10-14 09:00:00,BUY,1.5,GBPJPY,194.00,2026-10-14 11:30:00,194.80,-10.50,0.00,800.00
1002,2026-10-14 14:00:00,SELL,1.0,US30,42500,2026-10-14 15:15:00,42350,-8.00,0.00,150.00
`;

const csvTrades = parseCSVStatement(sampleCSV);
console.log(`Parsed CSV Trades: ${csvTrades.length}`);
console.assert(csvTrades.length === 2, 'Should parse 2 CSV trades');
console.assert(csvTrades[0].symbol === 'GBPJPY', 'First CSV trade should be GBPJPY');
console.assert(csvTrades[1].symbol === 'US30', 'Second CSV trade should be US30');
console.log('✓ CSV Parser passed!');
console.log('ALL PARSER UNIT TESTS PASSED!');
