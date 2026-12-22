param([string]$Json, [string]$Out)
# Builds «قاعدة الأسئلة»: every question as the game shows it, one sheet per section, stage by stage (Excel COM).
$d = [IO.File]::ReadAllText($Json, [Text.Encoding]::UTF8) | ConvertFrom-Json
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
$wb = $xl.Workbooks.Add()
while ($wb.Worksheets.Count -gt 1) { $wb.Worksheets.Item($wb.Worksheets.Count).Delete() }

$ws = $wb.Worksheets.Item(1); $ws.Name = 'اقرأني'; $ws.DisplayRightToLeft = $true
$lines = @(
 @('قاعدة أسئلة لعبة «حلّها صح!»', ''),
 @('', ''),
 @('ما في الملف', 'كل باب في ورقة: 100 مرحلة × 10 أسئلة، بالترتيب نفسه الذي تظهر به في اللعبة (المرحلة 1 سهلة، ثم من المتوسط إلى الصعب).'),
 @('الجواب الصحيح', 'العمود الأخضر. اللعبة تخلط ترتيب الخيارات وقت اللعب.'),
 @('الأعلام', 'السؤال الذي يعرض علمًا مكتوب فيه [علم اسم الدولة].'),
 @('ملاحظة', 'عند إعادة مرحلة تظهر أسئلة بديلة من مخزون احتياطي غير موجود في هذا الملف.'),
 @('للتصحيح', 'إذا وجدت خطأ، اكتب رقم الورقة والصف، أو استعمل زر ⚑ «بلّغ عن خطأ» داخل اللعبة.')
)
$arr = New-Object 'object[,]' $lines.Count, 2
for ($r = 0; $r -lt $lines.Count; $r++) { $arr[$r, 0] = [string]$lines[$r][0]; $arr[$r, 1] = [string]$lines[$r][1] }
$rg = $ws.Range($ws.Cells(1, 1), $ws.Cells($lines.Count, 2)); $rg.Value2 = $arr; $rg.Font.Name = 'Arial'; $rg.Font.Size = 12; $rg.WrapText = $true; $rg.VerticalAlignment = -4108
$ws.Columns.Item(1).ColumnWidth = 20; $ws.Columns.Item(2).ColumnWidth = 95
$ws.Cells(1, 1).Font.Size = 18; $ws.Cells(1, 1).Font.Bold = $true; $ws.Range('A3:A7').Font.Bold = $true

$headers = @('المرحلة', 'السؤال', 'الجواب الصحيح', 'خيار خاطئ 1', 'خيار خاطئ 2', 'خيار خاطئ 3', 'الشرح')
foreach ($p in $d.PSObject.Properties) {
  $ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = $p.Name; $ws.DisplayRightToLeft = $true
  $rows = @($p.Value); $nR = $rows.Count + 1; $nC = $headers.Count
  $arr = New-Object 'object[,]' $nR, $nC
  for ($c = 0; $c -lt $nC; $c++) { $arr[0, $c] = $headers[$c] }
  # plain [string]/[int]: PSObject-wrapped values reach Excel as blank cells
  for ($r = 0; $r -lt $rows.Count; $r++) { $row = @($rows[$r]); $arr[($r + 1), 0] = [int]$row[0]
    for ($c = 1; $c -lt $nC; $c++) { $arr[($r + 1), $c] = if ($c -lt $row.Count) { [string]$row[$c] } else { '' } } }
  $rng = $ws.Range($ws.Cells(1, 1), $ws.Cells($nR, $nC)); $rng.Value2 = $arr
  $rng.Font.Name = 'Arial'; $rng.Font.Size = 11; $rng.VerticalAlignment = -4108; $rng.WrapText = $true
  $rng.Borders.LineStyle = 1; $rng.Borders.Color = 0xD9D9D9
  $h = $ws.Range($ws.Cells(1, 1), $ws.Cells(1, $nC)); $h.Font.Bold = $true; $h.Font.Color = 0xFFFFFF; $h.Interior.Color = 255 + 122 * 256 + 47 * 65536; $h.RowHeight = 28; $h.HorizontalAlignment = -4108
  $ws.Range($ws.Cells(2, 3), $ws.Cells($nR, 3)).Interior.Color = 0xDAF5E2
  $ws.Range($ws.Cells(2, 1), $ws.Cells($nR, 1)).HorizontalAlignment = -4108
  $w = @(9, 55, 24, 22, 22, 22, 55); for ($c = 0; $c -lt $w.Count; $c++) { $ws.Columns.Item($c + 1).ColumnWidth = $w[$c] }
  $ws.Activate(); $xl.ActiveWindow.SplitRow = 1; $xl.ActiveWindow.SplitColumn = 0; $xl.ActiveWindow.FreezePanes = $true
  $rng.AutoFilter() | Out-Null
}
$wb.Worksheets.Item(1).Activate()
$wb.SaveAs($Out, 51)
$wb.Close($false); $xl.Quit()
[Runtime.InteropServices.Marshal]::ReleaseComObject($xl) | Out-Null
"saved"
