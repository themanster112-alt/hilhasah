param([string]$Json, [string]$Out)
# Builds the question-review workbook for «حلّها صح!» through Excel COM.
$d = [IO.File]::ReadAllText($Json, [Text.Encoding]::UTF8) | ConvertFrom-Json
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false; $xl.DisplayAlerts = $false
$wb = $xl.Workbooks.Add()
while ($wb.Worksheets.Count -gt 1) { $wb.Worksheets.Item($wb.Worksheets.Count).Delete() }

function Fill($ws, $headers, $rows, $widths, $diffCol, $diffMax) {
  $ws.DisplayRightToLeft = $true
  $nC = $headers.Count; $nR = $rows.Count + 1
  $arr = New-Object 'object[,]' $nR, $nC
  for ($c = 0; $c -lt $nC; $c++) { $arr[0, $c] = $headers[$c] }
  for ($r = 0; $r -lt $rows.Count; $r++) { for ($c = 0; $c -lt $nC; $c++) { $arr[($r + 1), $c] = $rows[$r][$c] } }
  $rng = $ws.Range($ws.Cells(1, 1), $ws.Cells($nR, $nC)); $rng.Value2 = $arr
  $rng.Font.Name = 'Arial'; $rng.Font.Size = 12; $rng.VerticalAlignment = -4108; $rng.WrapText = $true
  $rng.Borders.LineStyle = 1; $rng.Borders.Color = 0xD9D9D9
  # Excel colours are R + G*256 + B*65536: game orange #FF7A2F
  $h = $ws.Range($ws.Cells(1, 1), $ws.Cells(1, $nC)); $h.Font.Bold = $true; $h.Font.Color = 0xFFFFFF; $h.Interior.Color = 255 + 122 * 256 + 47 * 65536
  $h.RowHeight = 28; $h.HorizontalAlignment = -4108
  for ($c = 0; $c -lt $widths.Count; $c++) { $ws.Columns.Item($c + 1).ColumnWidth = $widths[$c] }
  # correct-answer column tinted green
  if ($headers -contains 'الجواب الصحيح') { $ci = [array]::IndexOf($headers, 'الجواب الصحيح') + 1; $ws.Range($ws.Cells(2, $ci), $ws.Cells($nR, $ci)).Interior.Color = 0xDAF5E2 }
  if ($diffCol) {
    $dr = $ws.Range($ws.Cells(2, $diffCol), $ws.Cells($nR + 300, $diffCol)); $dr.HorizontalAlignment = -4108
    $dr.Validation.Delete(); $dr.Validation.Add(1, 1, 1, '1', "$diffMax") | Out-Null
    $dr.Validation.ErrorMessage = "الصعوبة رقم من 1 إلى $diffMax"; $dr.Validation.InputMessage = "1 سهل … $diffMax صعب"
  }
  $ws.Range($ws.Cells(2, 1), $ws.Cells($nR, 1)).HorizontalAlignment = -4108
  $ws.Activate(); $xl.ActiveWindow.SplitRow = 1; $xl.ActiveWindow.SplitColumn = 0; $xl.ActiveWindow.FreezePanes = $true
  $ws.Range($ws.Cells(1, 1), $ws.Cells($nR, $nC)).AutoFilter() | Out-Null
}

function Mcq($name, $items) {
  $ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = $name
  $rows = @(); $i = 0; foreach ($q in $items) { $i++; $rows += , @($i, $q[0], $q[1], $q[2], $q[3], $q[4], $q[5]) }
  Fill $ws @('رقم', 'السؤال', 'الجواب الصحيح', 'خيار خاطئ 1', 'خيار خاطئ 2', 'خيار خاطئ 3', 'الصعوبة') $rows @(6, 55, 24, 22, 22, 22, 9) 7 3
}

# 1) read-me sheet
$ws = $wb.Worksheets.Item(1); $ws.Name = 'اقرأني'; $ws.DisplayRightToLeft = $true
$lines = @(
 @('قاعدة أسئلة لعبة «حلّها صح!»', ''),
 @('', ''),
 @('كيف تراجع وتعدّل', ''),
 @('1', 'كل باب في ورقة مستقلة: أسئلة دينية، فكر بسرعة، رياضة، أمثال شعبية، وأوراق باب جغرافيا (الدول والعواصم، معلومات، معالم، عملات، لغات، الدول المجاورة، دول بلا ساحل).'),
 @('2', 'يمكنك تعديل أي خلية: نص السؤال، الجواب الصحيح، الخيارات الخاطئة، والصعوبة.'),
 @('3', 'لإضافة سؤال جديد اكتبه في أول صف فارغ أسفل الجدول، واترك عمود «رقم» فارغاً.'),
 @('4', 'لحذف سؤال احذف الصف كاملاً.'),
 @('5', 'عمود «الجواب الصحيح» (الأخضر) هو الإجابة الصحيحة دائماً. اللعبة تخلط ترتيب الخيارات وقت اللعب.'),
 @('6', 'الخيارات الأربعة يجب أن تكون مختلفة عن بعضها.'),
 @('7', 'الصعوبة: 1 سهل، 2 متوسط، 3 صعب (في الدول من 1 إلى 5). المراحل تُرتّب من الأسهل إلى الأصعب.'),
 @('8', 'في ورقة الأمثال: اكتب بداية المثل في عمود وتكملته في العمود التالي.'),
 @('9', 'احفظ الملف وأرسله، وسيُحدَّث في اللعبة بعد فحص آلي للأخطاء.'),
 @('', ''),
 @('مثال على صف سؤال', ''),
 @('السؤال', 'كم عدد أركان الإسلام؟'),
 @('الجواب الصحيح', '5'),
 @('خيار خاطئ 1 / 2 / 3', '4 / 6 / 7'),
 @('الصعوبة', '1')
)
$arr = New-Object 'object[,]' $lines.Count, 2
for ($r = 0; $r -lt $lines.Count; $r++) { $arr[$r, 0] = $lines[$r][0]; $arr[$r, 1] = $lines[$r][1] }
$rg = $ws.Range($ws.Cells(1, 1), $ws.Cells($lines.Count, 2)); $rg.Value2 = $arr; $rg.Font.Name = 'Arial'; $rg.Font.Size = 12; $rg.WrapText = $true; $rg.VerticalAlignment = -4108
$ws.Columns.Item(1).ColumnWidth = 22; $ws.Columns.Item(2).ColumnWidth = 95
$ws.Cells(1, 1).Font.Size = 18; $ws.Cells(1, 1).Font.Bold = $true
foreach ($r in 3, 14) { $ws.Cells($r, 1).Font.Bold = $true; $ws.Cells($r, 1).Font.Size = 14 }
$ws.Range('A4:A12').HorizontalAlignment = -4108
$ws.Range('A15:B18').Interior.Color = 0xDAF5E2

Mcq 'أسئلة دينية' $d.religion
Mcq 'فكر بسرعة' $d.trivia
Mcq 'رياضة' $d.sports

$ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = 'أمثال شعبية'
$rows = @(); $i = 0; foreach ($p in $d.proverbs) { $i++; $rows += , @($i, $p[0], $p[1], $p[2], $p[3]) }
Fill $ws @('رقم', 'بداية المثل', 'تكملة المثل', 'الصعوبة', 'المعنى') $rows @(6, 40, 40, 9, 60) 4 3

$ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = 'الدول والعواصم'
$reg = @{ arab = 'عربية'; europe = 'أوروبا'; asia = 'آسيا'; africa = 'أفريقيا'; americas = 'الأمريكتان'; oceania = 'أوقيانوسيا' }
$rows = @(); foreach ($c in $d.countries) { $cap = if ($c[2]) { $c[2] } else { '(لا تُسأل: عاصمة مختلف عليها)' }; $rows += , @($c[0], $c[1], $cap, $c[3], $reg[$c[4]]) }
Fill $ws @('الرمز الدولي', 'الدولة', 'العاصمة', 'الصعوبة', 'المنطقة') $rows @(12, 28, 30, 9, 14) 4 5
$ws.Name = 'جغرافيا - الدول والعواصم'

function Sheet($name, $headers, $rows, $widths, $diffCol, $diffMax) {
  $ws = $wb.Worksheets.Add([Type]::Missing, $wb.Worksheets.Item($wb.Worksheets.Count)); $ws.Name = $name
  Fill $ws $headers $rows $widths $diffCol $diffMax
}
$rows = @(); $i = 0; foreach ($q in $d.geoFacts) { $i++; $rows += , @($i, $q[0], $q[1], $q[2], $q[3], $q[4], $q[5], $q[6]) }
Sheet 'جغرافيا - معلومات' @('رقم', 'السؤال', 'الجواب الصحيح', 'خيار خاطئ 1', 'خيار خاطئ 2', 'خيار خاطئ 3', 'الصعوبة', 'الشرح') $rows @(6, 50, 22, 20, 20, 20, 9, 55) 7 3
$rows = @(); $i = 0; foreach ($q in $d.landmarks) { $i++; $rows += , @($i, $q[0], $q[1], $q[2]) }
Sheet 'جغرافيا - معالم' @('رقم', 'المعلم', 'الدولة', 'الصعوبة') $rows @(6, 40, 26, 9) 4 3
$rows = @(); $i = 0; foreach ($q in $d.currency) { $i++; $rows += , @($i, $q[0], $q[1], $q[2]) }
Sheet 'جغرافيا - عملات' @('رقم', 'الدولة', 'العملة', 'الصعوبة') $rows @(6, 28, 26, 9) 4 3
$rows = @(); $i = 0; foreach ($q in $d.lang) { $i++; $rows += , @($i, $q[0], $q[1], $q[2]) }
Sheet 'جغرافيا - لغات' @('رقم', 'الدولة', 'اللغة الرسمية', 'الصعوبة') $rows @(6, 28, 26, 9) 4 3
$rows = @(); $i = 0; foreach ($q in $d.borders) { $i++; $rows += , @($i, $q[0], $q[1]) }
Sheet 'جغرافيا - الدول المجاورة' @('رقم', 'الدولة', 'جيرانها برّاً (القائمة كاملة)') $rows @(6, 24, 90) $null 0
$rows = @(); $i = 0; foreach ($q in $d.landlocked) { $i++; $rows += , @($i, $q[0], $q[1]) }
Sheet 'جغرافيا - دول بلا ساحل' @('رقم', 'الرمز الدولي', 'الدولة') $rows @(6, 12, 30) $null 0
$rows = @(); $i = 0; foreach ($q in $d.career) { $i++; $rows += , @($i, $q[0], $q[1], $q[2]) }
Sheet 'رياضة - مسيرة اللاعبين' @('رقم', 'اللاعب', 'أبرز أنديته بالترتيب', 'الشهرة (1 مشهور جداً)') $rows @(6, 24, 90, 12) 4 3

$wb.Worksheets.Item(1).Activate()
$wb.SaveAs($Out, 51)
$wb.Close($false); $xl.Quit()
[Runtime.InteropServices.Marshal]::ReleaseComObject($xl) | Out-Null
"saved"
