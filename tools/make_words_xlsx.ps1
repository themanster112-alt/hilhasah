param([string]$Json, [string]$Out)
# Builds the word-grid workbook for «حلّها صح!»: the 200 levels and the word dictionary (Excel COM).
$d = [IO.File]::ReadAllText($Json, [Text.Encoding]::UTF8) | ConvertFrom-Json
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
$wb = $xl.Workbooks.Add()
while ($wb.Worksheets.Count -gt 1) { $wb.Worksheets.Item($wb.Worksheets.Count).Delete() }

function Fill($ws, $headers, $rows, $widths) {
  $ws.DisplayRightToLeft = $true
  $nC = $headers.Count; $nR = $rows.Count + 1
  $arr = New-Object 'object[,]' $nR, $nC
  for ($c = 0; $c -lt $nC; $c++) { $arr[0, $c] = $headers[$c] }
  for ($r = 0; $r -lt $rows.Count; $r++) { for ($c = 0; $c -lt $nC; $c++) { $arr[($r + 1), $c] = $rows[$r][$c] } }
  $rng = $ws.Range($ws.Cells(1, 1), $ws.Cells($nR, $nC)); $rng.Value2 = $arr
  $rng.Font.Name = 'Arial'; $rng.Font.Size = 12; $rng.VerticalAlignment = -4108; $rng.WrapText = $true
  $rng.Borders.LineStyle = 1; $rng.Borders.Color = 0xD9D9D9
  # game orange #FF7A2F (Excel colour = R + G*256 + B*65536)
  $h = $ws.Range($ws.Cells(1, 1), $ws.Cells(1, $nC)); $h.Font.Bold = $true; $h.Font.Color = 0xFFFFFF; $h.Interior.Color = 255 + 122 * 256 + 47 * 65536
  $h.RowHeight = 28; $h.HorizontalAlignment = -4108
  for ($c = 0; $c -lt $widths.Count; $c++) { $ws.Columns.Item($c + 1).ColumnWidth = $widths[$c] }
  $ws.Activate(); $xl.ActiveWindow.SplitRow = 1; $xl.ActiveWindow.SplitColumn = 0; $xl.ActiveWindow.FreezePanes = $true
  $ws.Range($ws.Cells(1, 1), $ws.Cells($nR, $nC)).AutoFilter() | Out-Null
}

# 1) read-me
$ws = $wb.Worksheets.Item(1); $ws.Name = 'اقرأني'; $ws.DisplayRightToLeft = $true
$lines = @(
 @('قاعدة شبكة الكلمات – لعبة «حلّها صح!»', ''),
 @('', ''),
 @('ورقة «المراحل»', 'كل صف مرحلة: الحروف التي تظهر في العجلة، والكلمات المطلوبة في الشبكة، والكلمات الإضافية الصحيحة التي تربح اللاعب عملات.'),
 @('ورقة «قاموس الكلمات»', 'كل الكلمات المعتمدة التي تُبنى منها المراحل.'),
 @('ملاحظة', 'الهمزة على الألف لا تُكتب في الشبكة: «أكل» تُكتب «اكل». المراحل تتدرج من 3 حروف إلى 7 حروف.'),
 @('للتعديل', 'عدّل أو أضف كلمات في «قاموس الكلمات» وأرسل الملف، وتُبنى المراحل من جديد مع فحص آلي.')
)
$arr = New-Object 'object[,]' $lines.Count, 2
for ($r = 0; $r -lt $lines.Count; $r++) { $arr[$r, 0] = $lines[$r][0]; $arr[$r, 1] = $lines[$r][1] }
$rg = $ws.Range($ws.Cells(1, 1), $ws.Cells($lines.Count, 2)); $rg.Value2 = $arr; $rg.Font.Name = 'Arial'; $rg.Font.Size = 12; $rg.WrapText = $true; $rg.VerticalAlignment = -4108
$ws.Columns.Item(1).ColumnWidth = 24; $ws.Columns.Item(2).ColumnWidth = 95
$ws.Cells(1, 1).Font.Size = 18; $ws.Cells(1, 1).Font.Bold = $true
$ws.Range('A3:A6').Font.Bold = $true

# 2) levels
$ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = 'المراحل'
$rows = @(); foreach ($L in $d.levels) { $g = @($L[2]); $b = @($L[3]); $rows += , @($L[0], $L[1], $L[1].Length, ($g -join '، '), $g.Count, ($b -join '، '), $b.Count) }
Fill $ws @('المرحلة', 'الحروف', 'عدد الحروف', 'كلمات الشبكة', 'عددها', 'الكلمات الإضافية', 'عددها') $rows @(9, 14, 10, 50, 8, 70, 8)

# 3) dictionary
$ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = 'قاموس الكلمات'
# plain [string]/[int]: values that went through Sort-Object are PSObject-wrapped and reach Excel as blank cells
$rows = @(); $i = 0; foreach ($w in ($d.words | Sort-Object { $_.Length }, { $_ })) { $i++; $rows += , @([int]$i, [string]$w, [int]([string]$w).Length) }
Fill $ws @('رقم', 'الكلمة', 'عدد الحروف') $rows @(8, 24, 12)

$wb.Worksheets.Item(1).Activate()
$wb.SaveAs($Out, 51)
$wb.Close($false); $xl.Quit()
[Runtime.InteropServices.Marshal]::ReleaseComObject($xl) | Out-Null
"saved"
