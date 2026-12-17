# 싯다르타 ↔ 한글 다리. 한 줄에 JSON 명령 하나를 받아 한글 자동화(HWPFrame.HwpObject)로 실행하고, 결과를 JSON 한 줄로 돌려줌.
[Console]::InputEncoding  = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class SdtWin {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetLong(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref PT p);
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L; public int T; public int R; public int B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RC r, int sz);
  [DllImport("user32.dll")] public static extern int SetWindowRgn(IntPtr h, IntPtr r, bool redraw);
  [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
  [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int l, int t, int r, int b);
  [DllImport("gdi32.dll")] public static extern int CombineRgn(IntPtr d, IntPtr a, IntPtr b, int mode);
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr o);
}
"@
# GOE 메신저 쪽지 자동 작성(급식지도 예약 전송): 메신저 창의 컨트롤 번호로 글 넣고, 달력·드롭다운은 실제 클릭
Add-Type -TypeDefinition @"
using System;using System.Text;using System.Collections.Generic;using System.Runtime.InteropServices;
public static class GoeW{
 public delegate bool EP(IntPtr h,IntPtr l);
 [DllImport("user32.dll",CharSet=CharSet.Unicode,EntryPoint="SendMessageW")] public static extern IntPtr SendStr(IntPtr h,int m,IntPtr w,string l);
 [DllImport("user32.dll",CharSet=CharSet.Unicode,EntryPoint="SendMessageW")] public static extern IntPtr SendSb(IntPtr h,int m,IntPtr w,StringBuilder l);
 [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(EP f,IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p,EP f,IntPtr l);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 public struct RECT{public int L,T,R,B;}
 public static string Text(IntPtr h){var sb=new StringBuilder(8192);SendSb(h,0x0D,(IntPtr)8192,sb);return sb.ToString();}
 public static string Cls(IntPtr h){var sb=new StringBuilder(256);GetClassName(h,sb,256);return sb.ToString();}
 public static List<IntPtr> Tops(){var l=new List<IntPtr>();EP f=(h,p)=>{l.Add(h);return true;};EnumWindows(f,IntPtr.Zero);GC.KeepAlive(f);return l;}
 public static List<IntPtr> Kids(IntPtr p){var l=new List<IntPtr>();EP f=(h,x)=>{l.Add(h);return true;};EnumChildWindows(p,f,IntPtr.Zero);GC.KeepAlive(f);return l;}
 public static void Click(IntPtr h,int x,int y,bool dbl){RECT r;GetClientRect(h,out r);if(x<0)x=(r.R-r.L)/2;if(y<0)y=(r.B-r.T)/2;IntPtr lp=(IntPtr)((y<<16)|(x&0xFFFF));
  PostMessage(h,0x0200,IntPtr.Zero,lp);PostMessage(h,0x0201,(IntPtr)1,lp);PostMessage(h,0x0202,IntPtr.Zero,lp);
  if(dbl){PostMessage(h,0x0203,(IntPtr)1,lp);PostMessage(h,0x0202,IntPtr.Zero,lp);}}
 [DllImport("user32.dll",EntryPoint="SendMessageW")] public static extern IntPtr Send(IntPtr h,int m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern void mouse_event(int f,int x,int y,int d,IntPtr e);
 [DllImport("user32.dll")] public static extern void keybd_event(byte vk,byte sc,int f,IntPtr e);
 [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h,int f);
 public static void RealClick(IntPtr h){RECT r;GetWindowRect(h,out r);SetForegroundWindow(GetAncestor(h,2));System.Threading.Thread.Sleep(150);SetCursorPos((r.L+r.R)/2,(r.T+r.B)/2);System.Threading.Thread.Sleep(80);mouse_event(2,0,0,0,IntPtr.Zero);mouse_event(4,0,0,0,IntPtr.Zero);}
 public static void RealClickAt(IntPtr h,double fx){RECT r;GetWindowRect(h,out r);SetForegroundWindow(GetAncestor(h,2));System.Threading.Thread.Sleep(150);SetCursorPos(r.L+(int)((r.R-r.L)*fx),(r.T+r.B)/2);System.Threading.Thread.Sleep(80);mouse_event(2,0,0,0,IntPtr.Zero);mouse_event(4,0,0,0,IntPtr.Zero);}
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h,ref POINT p);
 public struct POINT{public int X,Y;}
 [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a,bool i,uint pid);
 [DllImport("kernel32.dll")] static extern IntPtr VirtualAllocEx(IntPtr h,IntPtr a,int n,int t,int p);
 [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(IntPtr h,IntPtr a,int n,int t);
 [DllImport("kernel32.dll")] static extern bool WriteProcessMemory(IntPtr h,IntPtr a,byte[] b,int n,out IntPtr w);
 [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h,IntPtr a,byte[] b,int n,out IntPtr r);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 // 달력(SysMonthCal32)에서 그 날짜 칸의 화면 좌표 찾기: MCM_HITTEST로 칸마다 물어봄
 [DllImport("user32.dll")] static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern IntPtr GetWindowDpiAwarenessContext(IntPtr h);
 [DllImport("user32.dll")] static extern int GetAwarenessFromDpiAwarenessContext(IntPtr c);
 [DllImport("user32.dll")] static extern uint GetDpiForSystem();
 [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h,int f);
 [DllImport("shcore.dll")] static extern int GetDpiForMonitor(IntPtr m,int t,out uint x,out uint y);
 [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
 public static void DpiAware(){try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch{}try{SetThreadDpiAwarenessContext(new IntPtr(-4));}catch{try{SetProcessDPIAware();}catch{}}}
 // 상대 창이 쓰는 좌표 단위 → 실제 화면 픽셀 배율
 public static double Scale(IntPtr h){try{int a=GetAwarenessFromDpiAwarenessContext(GetWindowDpiAwarenessContext(h));uint mx,my;GetDpiForMonitor(MonitorFromWindow(h,2),0,out mx,out my);
   if(a==0)return mx/96.0;if(a==1)return mx/(double)GetDpiForSystem();}catch{}return 1.0;}
 // 보이는 날짜 칸을 하나씩 물어봄: 목표 칸 좌표(sx,sy)와, 못 찾으면 넘겨 갈 수 있게 가장 늦은 날짜 칸(lx,ly, lk=yyyymmdd)
 public static string FindDay(IntPtr cal,int y,int m,int d,out int sx,out int sy,out int lx,out int ly,out int lk){
  sx=-1;sy=-1;lx=-1;ly=-1;lk=0;uint pid;GetWindowThreadProcessId(cal,out pid);IntPtr ph=OpenProcess(0x38,false,pid);if(ph==IntPtr.Zero)return "OpenProcess 실패";
  double sc=Scale(cal);POINT o;o.X=0;o.Y=0;ClientToScreen(cal,ref o);
  IntPtr mem=VirtualAllocEx(ph,IntPtr.Zero,64,0x3000,4);RECT rc;GetClientRect(cal,out rc);rc.R=(int)(rc.R/sc);rc.B=(int)(rc.B/sc);var seen=new System.Collections.Generic.HashSet<string>();string first=null,last=null;IntPtr n;
  try{for(int yy=2;yy<rc.B;yy+=5)for(int xx=2;xx<rc.R;xx+=5){byte[] b=new byte[32];BitConverter.GetBytes(32).CopyTo(b,0);BitConverter.GetBytes(xx).CopyTo(b,4);BitConverter.GetBytes(yy).CopyTo(b,8);
    WriteProcessMemory(ph,mem,b,32,out n);Send(cal,0x100E,IntPtr.Zero,mem);ReadProcessMemory(ph,mem,b,32,out n);uint hit=BitConverter.ToUInt32(b,12);
    if((hit&0xFFFFF)==0x20001){int Y=BitConverter.ToUInt16(b,16),M=BitConverter.ToUInt16(b,18),D=BitConverter.ToUInt16(b,22);string k=Y+"/"+M+"/"+D;if(first==null)first=k;last=k;int kk=Y*10000+M*100+D;if(kk>lk){lk=kk;lx=o.X+(int)((xx+3)*sc);ly=o.Y+(int)((yy+3)*sc);}
      if(Y==y&&M==m&&D==d&&sx<0){sx=o.X+(int)((xx+3)*sc);sy=o.Y+(int)((yy+3)*sc);}}}}
  finally{VirtualFreeEx(ph,mem,0,0x8000);CloseHandle(ph);}
  return "배율 "+sc+", 보이는 날짜 "+(first??"없음")+" ~ "+(last??"없음");}
 public static void RealClickXY(IntPtr top,int x,int y){SetForegroundWindow(top);System.Threading.Thread.Sleep(150);SetCursorPos(x,y);System.Threading.Thread.Sleep(80);mouse_event(2,0,0,0,IntPtr.Zero);mouse_event(4,0,0,0,IntPtr.Zero);}
 public static void Key(byte vk){keybd_event(vk,0,0,IntPtr.Zero);keybd_event(vk,0,2,IntPtr.Zero);}
 public static int Width(IntPtr h){RECT r;GetWindowRect(h,out r);return r.R-r.L;}
 [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr a,int x,int y,int w,int hh,uint f);
 [StructLayout(LayoutKind.Sequential)] public struct MONINFO{public int cb;public RECT mon;public RECT work;public uint flags;}
 [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m,ref MONINFO i);
 // 쪽지 창을 그 모니터 작업 영역 왼쪽 위로 옮김 (메신저가 창을 계단식으로 점점 아래에 띄워 달력이 화면 밖으로 나가는 것 방지)
 // 예약 전송 창을 쪽지 창 바로 오른쪽 위에 붙임 (듀얼 모니터에서 다른 화면에 뜨는 것 방지). 오른쪽에 자리가 없으면 왼쪽에
 public static void PlaceBeside(IntPtr pk,IntPtr win){RECT w,p;GetWindowRect(win,out w);GetWindowRect(pk,out p);int pw=p.R-p.L;MONINFO mi=new MONINFO();mi.cb=Marshal.SizeOf(typeof(MONINFO));
  int x=w.R+2;if(GetMonitorInfo(MonitorFromWindow(win,2),ref mi)&&x+pw>mi.work.R)x=w.L-pw-2;SetWindowPos(pk,IntPtr.Zero,x,w.T+70,0,0,0x0001|0x0004|0x0010);}
 // 쪽지 창을 그 모니터 작업 영역 한가운데로 (사용자 추가 창은 쪽지 창 안에 뜨므로 같이 가운데)
 public static void ToCenter(IntPtr h){MONINFO mi=new MONINFO();mi.cb=Marshal.SizeOf(typeof(MONINFO));if(!GetMonitorInfo(MonitorFromWindow(h,2),ref mi))return;RECT r;GetWindowRect(h,out r);
  int w=r.R-r.L,hh=r.B-r.T,x=mi.work.L+Math.Max(0,(mi.work.R-mi.work.L-w)/2),y=mi.work.T+Math.Max(0,(mi.work.B-mi.work.T-hh)/2);SetWindowPos(h,IntPtr.Zero,x,y,0,0,0x0001|0x0004|0x0010);}
 public static void ToTopLeft(IntPtr h){MONINFO mi=new MONINFO();mi.cb=Marshal.SizeOf(typeof(MONINFO));if(!GetMonitorInfo(MonitorFromWindow(h,2),ref mi))return;SetWindowPos(h,IntPtr.Zero,mi.work.L+40,mi.work.T+10,0,0,0x0001|0x0004|0x0010);}
}
"@
# 모니터마다 배율이 달라도 실제 화면 좌표로 다루게 (안 되면 예전 방식)
$dpiOk = $false; try { $dpiOk = [SdtWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) } catch {}
if (-not $dpiOk) { [void][SdtWin]::SetProcessDPIAware() }
$script:own = [IntPtr]::Zero
$script:embedded = [IntPtr]::Zero; $script:oldStyle = [IntPtr]::Zero; $script:rgn = ''; $script:titleAt = 0; $script:kidScanned = $false
function Get-OwnWindow {
  # 이 스크립트를 띄운 싯다르타 프로그램의 창
  try {
    $pp = (Get-CimInstance Win32_Process -Filter "ProcessId=$PID").ParentProcessId
    $p = Get-Process -Id $pp -ErrorAction SilentlyContinue
    if ($p -and $p.MainWindowHandle -ne [IntPtr]::Zero) { return $p.MainWindowHandle }
  } catch {}
  $q = Get-Process | Where-Object { $_.MainWindowTitle -like '*싯다르타*' -and $_.ProcessName -ne 'Hwp' } | Select-Object -First 1
  if ($q) { return $q.MainWindowHandle } else { return [IntPtr]::Zero }
}
function Show-HiddenHwp($title) {
  # 'away'로 숨겨 둔 한글 창(ShowWindow 0)은 COM Visible만으로는 다시 안 보여서 대표 창을 못 찾음 → 제목으로 찾아 다시 보이게
  $ids = @{}; Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | ForEach-Object { $ids[[uint32]$_.Id] = 1 }
  if (-not $ids.Count) { return [IntPtr]::Zero }
  foreach ($t in [GoeW]::Tops()) {
    $pid2 = [uint32]0; [void][GoeW]::GetWindowThreadProcessId($t, [ref]$pid2)
    if (-not $ids.ContainsKey($pid2) -or [GoeW]::IsWindowVisible($t)) { continue }
    $tx = [GoeW]::Text($t); if (-not $tx) { continue }
    if ($title) { if (-not $tx.Contains([string]$title)) { continue } } elseif ($tx -notmatch '한글|Hwp') { continue }
    if ((([Int64][SdtWin]::GetLong($t, -16)) -band [Int64]0x00C00000) -ne [Int64]0x00C00000) { Restore-Win $t }
    [void][SdtWin]::ShowWindow($t, 5); return $t
  }
  return [IntPtr]::Zero
}
function Get-HwpWindow($title) {
  # 지금 다루는 문서 이름이 제목에 있는 한글 창을 고름 (한글이 여러 개 떠 있어도 엉뚱한 창을 붙이지 않게)
  $ps = @(Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero })
  if ($title) { $hit = $ps | Where-Object { "$($_.MainWindowTitle)".Contains([string]$title) } | Select-Object -First 1; if ($hit) { return $hit.MainWindowHandle } }
  if ($title -or -not $ps.Count) { try { $hw = Show-HiddenHwp $title; if ($hw -ne [IntPtr]::Zero) { return $hw } } catch {} }
  $p = $ps | Sort-Object StartTime -Descending | Select-Object -First 1
  if ($p) { return $p.MainWindowHandle } else { return [IntPtr]::Zero }
}
function Get-WinTitle($w) { $p = Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -eq $w } | Select-Object -First 1; if ($p) { return "$($p.MainWindowTitle)" } else { return '' } }
function Hide-StrayHwp {
  # 제목줄 없이(붙여 둔 모양으로) 남아 있는 한글 창을 모두 찾아 원래 창으로 돌리고 숨김.
  # 프로세스의 대표 창(MainWindowHandle)만 보면 놓치는 경우가 있어 모든 최상위 창을 훑음
  $ids = @{}; Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | ForEach-Object { $ids[[uint32]$_.Id] = 1 }
  if (-not $ids.Count) { return 0 }
  $script:stray = New-Object System.Collections.ArrayList
  $cb = [GoeW+EP]{ param($hw, $l)
    $pid2 = [uint32]0; [void][GoeW]::GetWindowThreadProcessId($hw, [ref]$pid2)
    if ($ids.ContainsKey($pid2) -and [GoeW]::IsWindowVisible($hw) -and (([Int64][SdtWin]::GetLong($hw, -16)) -band [Int64]0x00C00000) -ne [Int64]0x00C00000 -and (([Int64][SdtWin]::GetLong($hw, -16)) -band [Int64]0x40000000) -eq 0) { [void]$script:stray.Add($hw) }
    return $true }
  [void][GoeW]::EnumWindows($cb, [IntPtr]::Zero)
  foreach ($hw in $script:stray) { Restore-Win $hw; [void][SdtWin]::ShowWindow($hw, 0) }
  return $script:stray.Count
}
function Find-ChildHwp {
  # 싯다르타 창 안에 자식 창으로 넣어 둔 한글 창 (새로고침·스크립트 재시작 뒤에도 찾게)
  $own = $script:own; if ($own -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($own)) { $own = Get-OwnWindow; $script:own = $own }
  if ($own -eq [IntPtr]::Zero) { return [IntPtr]::Zero }
  $ids = @{}; Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | ForEach-Object { $ids[[uint32]$_.Id] = 1 }
  if (-not $ids.Count) { return [IntPtr]::Zero }
  $script:kid = [IntPtr]::Zero
  $cb = [GoeW+EP]{ param($hw, $l)
    $pid2 = [uint32]0; [void][GoeW]::GetWindowThreadProcessId($hw, [ref]$pid2)
    if ($ids.ContainsKey($pid2) -and [SdtWin]::GetParent($hw) -eq $own) { $script:kid = $hw; return $false }
    return $true }
  [void][GoeW]::EnumChildWindows($own, $cb, [IntPtr]::Zero)
  return $script:kid
}
function Restore-Win($w) {
  # 제목줄 없이 붙여 두었던 한글 창을 원래 창으로
  if ($w -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($w)) { return }
  [void][SdtWin]::SetWindowRgn($w, [IntPtr]::Zero, $true); $script:rgn = ''
  if ((([Int64][SdtWin]::GetLong($w, -16)) -band [Int64]0x40000000) -ne 0) {
    [void][SdtWin]::SetParent($w, [IntPtr]::Zero)
    [void][SdtWin]::SetLong($w, -16, [IntPtr]((([Int64][SdtWin]::GetLong($w, -16)) -band (-bnot [Int64]0x40000000)) -bor [Int64]0x00CF0000))
  }
  $st = [Int64][SdtWin]::GetLong($w, -16) -bor [Int64]0x00CF0000
  [void][SdtWin]::SetLong($w, -16, [IntPtr]$st); [void][SdtWin]::SetLong($w, -8, [IntPtr]::Zero)
  [void][SdtWin]::SetWindowPos($w, [IntPtr]::Zero, 0, 0, 0, 0, 0x0001 -bor 0x0002 -bor 0x0004 -bor 0x0020)
}
$script:hwp = $null

# 문서 폭에 맞춰 보기 (좁은 칸에 붙여도 글이 한눈에 들어오게)
function Fit-Width($h) {
  try { $p = $h.HParameterSet.HViewProperties; [void]$h.HAction.GetDefault('ViewZoom', $p.HSet); $p.ZoomType = 0; $p.ZoomRatio = 100; [void]$h.HAction.Execute('ViewZoom', $p.HSet) } catch {}
}

# 한컴 보안 모듈(FilePathCheckerModule.dll)을 내려받아 레지스트리에 등록 (한 번만)
function Ensure-Module {
  try {
    $dir = Join-Path $env:LOCALAPPDATA 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $dll = Join-Path $dir 'FilePathCheckerModule.dll'
    if (-not (Test-Path $dll) -or (Get-Item $dll).Length -lt 100000) {
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      Invoke-WebRequest -UseBasicParsing -Uri 'https://rosy-phi-35.vercel.app/desktop/FilePathCheckerModule.dll' -OutFile $dll
    }
    foreach ($k in @('HKCU:\Software\HNC\HwpAutomation\Modules', 'HKCU:\Software\Hnc\HwpUserAction\Modules')) {
      if (-not (Test-Path $k)) { New-Item -Path $k -Force | Out-Null }
      Set-ItemProperty -Path $k -Name 'FilePathCheckerModule' -Value $dll
    }
  } catch {}
}

function Get-Hwp {
  if ($script:hwp) {
    $alive = $false
    try { [void]$script:hwp.XHwpWindows.Count; $alive = $true } catch {}
    if ($alive) { return $script:hwp }
    $script:hwp = $null; $script:embedded = [IntPtr]::Zero
  }
  Ensure-Module
  $h = New-Object -ComObject 'HWPFrame.HwpObject'
  # 파일 열고 저장할 때마다 뜨는 "접근 허용" 창을 없애는 한컴 보안 모듈
  try { [void]$h.RegisterModule('FilePathCheckDLL', 'FilePathCheckerModule') } catch {}
  try { $h.XHwpWindows.Item(0).Visible = $true } catch {}
  $script:hwp = $h
  return $h
}
function Reply($id, $ok, $result, $err) {
  $o = [ordered]@{ id = $id; ok = $ok }
  if ($ok) { $o.result = $result } else { $o.error = "$err" }
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 6))
  [Console]::Out.Flush()
}
function Do-Find($h, $find) {
  # 문서 처음부터 찾아서 있는지만 확인
  [void]$h.MovePos(2)
  $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
  [void]$act.GetDefault('ForwardFind', $p.HSet)
  $p.FindString = $find; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
  $ok = [bool]$act.Execute('ForwardFind', $p.HSet)
  try { [void]$h.Run('Cancel') } catch {}
  return $ok
}
function Do-Replace($h, $find, $repl) {
  $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
  [void]$act.GetDefault('AllReplace', $p.HSet)
  $p.FindString = $find; $p.ReplaceString = $repl
  $p.IgnoreMessage = 1; $p.Direction = $h.FindDir('AllDoc'); $p.FindRegExp = 0; $p.MatchCase = 1
  return [bool]$act.Execute('AllReplace', $p.HSet)
}

# ---- GOE 메신저 ----
function Log($m){ $script:goeLog += "$m`n" }
function Find($parent,$cls,$id,$txt){ foreach($h in [GoeW]::Kids($parent)){ if($cls -and [GoeW]::Cls($h) -ne $cls){continue}; if($id -and [GoeW]::GetDlgCtrlID($h) -ne $id){continue}; if($txt -and [GoeW]::Text($h) -ne $txt){continue}; return $h }; return [IntPtr]::Zero }
function Wait($sb,$sec=6){ $t=(Get-Date).AddSeconds($sec); while((Get-Date) -lt $t){ $r=& $sb; if($r -and $r -ne [IntPtr]::Zero){return $r}; Start-Sleep -Milliseconds 200 }; return [IntPtr]::Zero }
function SetEdit($skin,$val,$label){ if($skin -eq [IntPtr]::Zero){ Stop "$label 칸을 못 찾았어요." }; $c=[GoeW]::Kids($skin)|Select-Object -First 1; if(-not $c){$c=$skin}; [void][GoeW]::SendStr($c,0x0C,[IntPtr]::Zero,$val); if([GoeW]::Text($c) -ne $val){ Stop "$label 칸에 '$val'이 안 들어갔어요." } }
function FindAny($txt){
  foreach($t in [GoeW]::Tops()){ if([GoeW]::Text($t) -like "*$txt*" -and [GoeW]::IsWindowVisible($t)){ return $t }
    if([GoeW]::Cls($t) -like '@Messenger7*' -or [GoeW]::Cls($t) -like 'Afx:*'){ foreach($k in [GoeW]::Kids($t)){ if([GoeW]::Text($k) -like "*$txt*" -and [GoeW]::IsWindowVisible($k)){ return $k } } } }
  return [IntPtr]::Zero }
function Dump($w){ foreach($k in @($w)+@([GoeW]::Kids($w))){ Log ("    [{0}] id={1} '{2}'" -f [GoeW]::Cls($k),[GoeW]::GetDlgCtrlID($k),([GoeW]::Text($k) -replace '\s+',' ').Substring(0,[Math]::Min(30,([GoeW]::Text($k)).Length))) } }
function Stop($m){ throw "쪽지: $m" }


function Nums($t){ @([regex]::Matches($t,'\d+') | ForEach-Object { [int]$_.Value }) }

function SendOne($When,$Names,$Title,$Body,$OrgName,$SendHour,$SendMin){
  $main = [GoeW]::Tops() | Where-Object { [GoeW]::Cls($_) -eq '@Messenger7_MainWnd' } | Select-Object -First 1
  if(-not $main){ Stop 'GOE 메신저가 켜져 있지 않아요.' }
  $before = @([GoeW]::Tops() | Where-Object { [GoeW]::Cls($_) -eq '@Messenger7_Wnd' -and [GoeW]::Text($_) -eq '쪽지 전송' })
  $btn = Find $main 'Button' 0 '쪽지 작성'
  if($btn -eq [IntPtr]::Zero){ Stop "메신저에서 '쪽지 작성' 버튼을 못 찾았어요. 메신저를 쪽지 탭에 두세요." }
  [GoeW]::Click($btn,-1,-1,$false)
  $script:win = Wait { [GoeW]::Tops() | Where-Object { [GoeW]::Cls($_) -eq '@Messenger7_Wnd' -and [GoeW]::Text($_) -eq '쪽지 전송' -and ($before -notcontains $_) } | Select-Object -First 1 }
  $win=$script:win
  if($win -eq [IntPtr]::Zero){ Stop '쪽지 창이 안 떴어요.' }
  Start-Sleep -Milliseconds 500
  [GoeW]::ToCenter($win); Start-Sleep -Milliseconds 200
  # 제목·본문
  SetEdit (Find $win 'UltariSkinEdit' 1015 $null) $Title '제목'
  $rich = Find $win 'RICHEDIT50W' 1016 $null
  [void][GoeW]::SendStr($rich,0x0C,[IntPtr]::Zero,$Body)
  # 받는 사람: 한 사람마다 사용자 추가 창을 새로 열어 검색 → 첫 줄 선택 → 확인 (한 창에서 연달아 고르면 두 번째가 빠짐)
  foreach($n in $Names){
    $dlg = [IntPtr]::Zero
    for($try=0; $try -lt 2 -and $dlg -eq [IntPtr]::Zero; $try++){ [GoeW]::Click((Find $win 'Button' 1022 $null),-1,-1,$false); $dlg = Wait { FindAny '사용자 추가' } 6 }
    if($dlg -eq [IntPtr]::Zero){ Stop "사용자 추가 창이 안 떴어요 ($n)." }
    Start-Sleep -Milliseconds 600
    $orgBox = Find $dlg 'UltariSkinEdit' 1013 $null
    $nameBox = [GoeW]::Kids($dlg) | Where-Object { [GoeW]::Cls($_) -eq 'UltariSkinEdit' -and [GoeW]::GetDlgCtrlID($_) -eq 1004 } | Sort-Object { [GoeW]::Width($_) } -Descending | Select-Object -First 1
    $list = [GoeW]::Kids($dlg) | Where-Object { [GoeW]::Text($_) -eq '검색 결과 리스트' } | Select-Object -First 1
    $search = Find $dlg 'Button' 1005 '검색'
    if(-not $nameBox -or -not $list -or $search -eq [IntPtr]::Zero){ Stop '사용자 추가 창에서 검색칸을 못 찾았어요. 검색 탭을 열어 두세요.' }
    SetEdit $orgBox $OrgName '소속'; SetEdit $nameBox $n '이름'
    [GoeW]::Click($search,-1,-1,$false); Start-Sleep -Milliseconds 1800
    [GoeW]::Click($list,80,14,$true); Start-Sleep -Milliseconds 700
    $ok = Find $dlg 'Button' 1001 '확인'; [GoeW]::Click($ok,-1,-1,$false); Start-Sleep -Milliseconds 900
    if([GoeW]::IsWindowVisible($dlg)){ [GoeW]::RealClick($ok); Start-Sleep -Milliseconds 900 }
    if([GoeW]::IsWindowVisible($dlg)){ Stop "사용자 추가 창이 안 닫혔어요 ($n)." }
  }
  # 예약
  [GoeW]::Click((Find $win 'Button' 1037 $null),-1,-1,$false)
  $script:pk = Wait { FindAny 'GOE메신저 Picker' }; $pk=$script:pk
  if($pk -eq [IntPtr]::Zero){ Stop '예약 전송 창이 안 떴어요.' }
  [GoeW]::PlaceBeside($pk,$win)
  Start-Sleep -Milliseconds 400
  $chk = Find $pk 'Button' 1006 $null
  if([int][GoeW]::Send($chk,0xF0,[IntPtr]::Zero,[IntPtr]::Zero) -ne 1){ [GoeW]::RealClick($chk); Start-Sleep -Milliseconds 400 }
  if([int][GoeW]::Send($chk,0xF0,[IntPtr]::Zero,[IntPtr]::Zero) -ne 1){ Stop '예약 체크가 안 됐어요.' }
  $dskin = Find $pk 'UltariSkinEdit' 1002 $null; $dc = [GoeW]::Kids($dskin) | Select-Object -First 1
  # 날짜: 달력을 열어 그 칸을 클릭. 달력에 아직 안 보이는 날(다음 달 등)이면 보이는 가장 늦은 날을 눌러 달력을 넘긴 뒤 다시 열어 찾음
  $wantK = $When.Year*10000+$When.Month*100+$When.Day
  for($try=0; $try -lt 4 -and ((Nums ([GoeW]::Text($dc))) -join ',') -ne (@($When.Year,$When.Month,$When.Day) -join ','); $try++){
    $dp = FindAny 'GOE메신저 Date Picker'
    if($dp -eq [IntPtr]::Zero){ [GoeW]::RealClickAt($dskin,0.92); $dp = Wait { FindAny 'GOE메신저 Date Picker' } 4 }
    if($dp -eq [IntPtr]::Zero){ Stop '달력이 안 떴어요.' }
    Start-Sleep -Milliseconds 300
    $cal = Find $dp 'SysMonthCal32' 0 $null
    $sx=0;$sy=0;$lx=0;$ly=0;$lk=0; $info = [GoeW]::FindDay($cal,$When.Year,$When.Month,$When.Day,[ref]$sx,[ref]$sy,[ref]$lx,[ref]$ly,[ref]$lk)
    if($sx -ge 0){ [GoeW]::RealClickXY($dp,$sx,$sy); Start-Sleep -Milliseconds 600; break }
    if($lx -lt 0 -or $lk -ge $wantK){ Stop "달력에서 $($When.Month)월 $($When.Day)일 칸을 못 찾았어요 ($info)." }
    [GoeW]::RealClickXY($dp,$lx,$ly); Start-Sleep -Milliseconds 700
  }
  if(((Nums ([GoeW]::Text($dc))) -join ',') -ne (@($When.Year,$When.Month,$When.Day) -join ',')){ Stop "날짜가 '$([GoeW]::Text($dc))'로 들어갔어요." }
  foreach($p in @(@(1003,$SendHour,'시'),@(1004,$SendMin,'분'))){
    $skin = Find $pk 'UltariSkinEdit' $p[0] $null; $c = [GoeW]::Kids($skin) | Select-Object -First 1
    if((Nums ([GoeW]::Text($c)))[0] -ne $p[1]){
      [GoeW]::RealClick($skin); Start-Sleep -Milliseconds 400
      for($i=0;$i -lt 40;$i++){ $cur=(Nums ([GoeW]::Text($c)))[0]; if($cur -eq $p[1]){break}; if($cur -gt $p[1]){[GoeW]::Key(0x26)}else{[GoeW]::Key(0x28)}; Start-Sleep -Milliseconds 100 }
      [GoeW]::Key(0x0D); Start-Sleep -Milliseconds 300
    }
    if((Nums ([GoeW]::Text($c)))[0] -ne $p[1]){ Stop "$($p[2])이 '$([GoeW]::Text($c))'로 들어갔어요." }
  }
  # 마지막으로 체크·날짜 다시 확인 후 예약 창 닫기
  if([int][GoeW]::Send($chk,0xF0,[IntPtr]::Zero,[IntPtr]::Zero) -ne 1){ Stop '예약 체크가 풀렸어요.' }
  if(((Nums ([GoeW]::Text($dc))) -join ',') -ne (@($When.Year,$When.Month,$When.Day) -join ',')){ Stop '날짜가 바뀌었어요.' }
  [GoeW]::Click((Find $pk 'Button' 1005 $null),-1,-1,$false); Start-Sleep -Milliseconds 500
  if([GoeW]::IsWindowVisible($pk)){ [GoeW]::RealClick((Find $pk 'Button' 1005 $null)); Start-Sleep -Milliseconds 500 }
  # 전송
  $tops0 = @([GoeW]::Tops())
  $send = Find $win 'Button' 1024 $null
  [GoeW]::Click($send,-1,-1,$false)
  $t=(Get-Date).AddSeconds(8)
  while((Get-Date) -lt $t -and [GoeW]::IsWindowVisible($win)){
    Start-Sleep -Milliseconds 400
    # 확인 창이 뜨면 내용을 보여 주고 멈춤 (처음 한 번은 직접 보기)
    $pop = [GoeW]::Tops() | Where-Object { $tops0 -notcontains $_ -and [GoeW]::IsWindowVisible($_) } | Select-Object -First 1
    if($pop){ Log ("  전송 후 뜬 창: '{0}'" -f [GoeW]::Text($pop)); Dump $pop; Stop '전송 후 확인 창이 떴어요. 이 화면을 캡처해 보내 주세요.' }
  }
  if([GoeW]::IsWindowVisible($win)){ Stop '전송 후에도 쪽지 창이 그대로예요.' }
}

# ---- 서류 글자 읽기: 윈도우 내장 OCR (인터넷 안 씀, PC 안에서만) ----
function Ocr-Image($b64) {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  $await = { param($op, $t) $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); [void]$task.Wait(-1); $task.Result }
  $lang = New-Object Windows.Globalization.Language 'ko'
  if (-not [Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)) {
    $have = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { $_.LanguageTag }) -join ', '
    throw "이 PC에 한국어 글자 인식이 설치돼 있지 않아요 (있는 언어: $have). 설정 > 시간 및 언어 > 언어 > 한국어 > 언어 옵션 > '광학 문자 인식'을 설치해 주세요."
  }
  $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
  $f = Join-Path $env:TEMP ('sdt-ocr-' + [guid]::NewGuid().ToString('N') + '.png')
  [IO.File]::WriteAllBytes($f, [Convert]::FromBase64String($b64))
  $stream = $null
  try {
    $file = & $await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f)) ([Windows.Storage.StorageFile])
    $stream = & $await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $dec = & $await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bmp = & $await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $res = & $await ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
    $lines = @()
    foreach ($ln in $res.Lines) {
      $ws = @($ln.Words); if (-not $ws.Count) { continue }
      $x = ($ws | ForEach-Object { $_.BoundingRect.X } | Measure-Object -Minimum).Minimum
      $y = ($ws | ForEach-Object { $_.BoundingRect.Y } | Measure-Object -Minimum).Minimum
      $r = ($ws | ForEach-Object { $_.BoundingRect.X + $_.BoundingRect.Width } | Measure-Object -Maximum).Maximum
      $b = ($ws | ForEach-Object { $_.BoundingRect.Y + $_.BoundingRect.Height } | Measure-Object -Maximum).Maximum
      $jt = ''; $pr = $null
      foreach ($wd in $ws) { $br0 = $wd.BoundingRect; if ($pr -ne $null -and ($br0.X - $pr) -gt ($br0.Height * 0.45)) { $jt += ' ' }; $jt += "$($wd.Text)"; $pr = $br0.X + $br0.Width }
      $lines += [ordered]@{ t = "$($ln.Text)"; j = $jt; x = [int]$x; y = [int]$y; w = [int]($r - $x); h = [int]($b - $y) }
    }
    return @{ lines = $lines; w = $bmp.PixelWidth; h = $bmp.PixelHeight }
  } finally {
    if ($stream) { try { $stream.Dispose() } catch {} }
    Remove-Item $f -ErrorAction SilentlyContinue
  }
}

# GOE 메신저 쪽지 읽기 창: 본문 서식(색·굵기·크기)은 화면 읽기(UI Automation)로, 머리글·발신자·첨부·수신자 칸은 그림이라 글자 인식(OCR)으로
function Goe-Ocr($top,$x,$y,$w,$hh){
  if(-not ('SdtGoeCap' -as [type])){
    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Drawing;
public static class SdtGoeCap {
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
  public struct RC { public int L, T, R, B; }
  public static string Shot(IntPtr h, int x, int y, int w, int ht, string f) {
    RC r; GetWindowRect(h, out r); int W = r.R - r.L, H = r.B - r.T; if (W <= 0 || H <= 0) return null;
    if (x < 0) x = 0; if (y < 0) y = 0; if (x + w > W) w = W - x; if (y + ht > H) ht = H - y; if (w < 8 || ht < 8) return null;
    using (var b = new Bitmap(W, H)) {
      using (var g = Graphics.FromImage(b)) { IntPtr dc = g.GetHdc(); PrintWindow(h, dc, 2); g.ReleaseHdc(dc); }
      using (var big = new Bitmap(w * 3, ht * 3)) {
        using (var g2 = Graphics.FromImage(big)) { g2.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g2.DrawImage(b, new Rectangle(0, 0, w * 3, ht * 3), new Rectangle(x, y, w, ht), GraphicsUnit.Pixel); }
        big.Save(f, System.Drawing.Imaging.ImageFormat.Png);
      }
    }
    return f;
  }
}
"@
  }
  $f=Join-Path $env:TEMP ('sdtgoe_'+[guid]::NewGuid().ToString('N')+'.png')
  try{
    if(-not [SdtGoeCap]::Shot($top,$x,$y,$w,$hh,$f)){ return @() }
    $r=Ocr-Image ([Convert]::ToBase64String([IO.File]::ReadAllBytes($f)))
    return @($r.lines | Sort-Object { $_.y },{ $_.x } | ForEach-Object { if($_.j){ "$($_.j)" } else { "$($_.t)" } })
  } catch { return @() } finally { Remove-Item $f -ErrorAction SilentlyContinue }
}
# 본문 속 그림(OLE 개체, 글자로는 U+FFFC): 그 자리로 스크롤해 화면에서 잘라 PNG로
function Goe-Imgs($top,$re){
  if(-not ('SdtReImg' -as [type])){
    Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Drawing;
public static class SdtReImg {
  [DllImport("user32.dll", EntryPoint="SendMessageW")] static extern IntPtr Send(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageW")] static extern IntPtr SendSb(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref PT p);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr VirtualAllocEx(IntPtr h, IntPtr a, int n, int t, int p);
  [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(IntPtr h, IntPtr a, int n, int t);
  [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr a, byte[] b, int n, out IntPtr r);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  public struct RC { public int L, T, R, B; } public struct PT { public int X, Y; }
  static PT Pos(IntPtr re, IntPtr ph, IntPtr mem, int cp) { Send(re, 0xD6, mem, (IntPtr)cp); byte[] b = new byte[8]; IntPtr n; ReadProcessMemory(ph, mem, b, 8, out n); PT p; p.X = BitConverter.ToInt32(b, 0); p.Y = BitConverter.ToInt32(b, 4); return p; }
  public static List<string> Imgs(IntPtr top, IntPtr re) {
    var outl = new List<string>();
    int len = (int)Send(re, 0x0E, IntPtr.Zero, IntPtr.Zero); if (len <= 0) return outl;
    var sb = new StringBuilder(len + 2); SendSb(re, 0x0D, (IntPtr)(len + 1), sb);
    string t = sb.ToString().Replace("\r\n", "\r");
    if (t.IndexOf('￼') < 0) return outl;
    uint pid; GetWindowThreadProcessId(re, out pid); IntPtr ph = OpenProcess(0x38, false, pid); if (ph == IntPtr.Zero) return outl;
    IntPtr mem = VirtualAllocEx(ph, IntPtr.Zero, 64, 0x3000, 4);
    try {
      RC cr; GetClientRect(re, out cr); PT o = new PT(); ClientToScreen(re, ref o); RC wr; GetWindowRect(top, out wr);
      for (int i = 0; i < t.Length && outl.Count < 10; i++) {
        if (t[i] != '￼') continue;
        Send(re, 0xB1, (IntPtr)i, (IntPtr)i); Send(re, 0xB7, IntPtr.Zero, IntPtr.Zero); System.Threading.Thread.Sleep(200);
        PT a = Pos(re, ph, mem, i), b = Pos(re, ph, mem, i + 1);
        int x0 = a.X, y0 = a.Y, x1 = (b.Y == a.Y && b.X > a.X) ? b.X : cr.R, y1 = cr.B;
        for (int j = i + 1; j <= Math.Min(t.Length, i + 400); j++) { PT c = Pos(re, ph, mem, j); if (c.Y > y0 + 4) { y1 = Math.Min(c.Y, cr.B); break; } }
        if (y1 - y0 < 8) { // 그림이 화면 아래로 잘림 → 그림 맨 위가 보이게 한 줄씩 내려 봄
          Send(re, 0xB6, IntPtr.Zero, (IntPtr)1); System.Threading.Thread.Sleep(150);
          a = Pos(re, ph, mem, i); x0 = a.X; y0 = a.Y; y1 = cr.B;
          for (int j = i + 1; j <= Math.Min(t.Length, i + 400); j++) { PT c = Pos(re, ph, mem, j); if (c.Y > y0 + 4) { y1 = Math.Min(c.Y, cr.B); break; } }
        }
        int W = wr.R - wr.L, H = wr.B - wr.T; int ox = o.X - wr.L, oy = o.Y - wr.T;
        int cx = ox + Math.Max(0, x0), cy = oy + Math.Max(0, y0), cw = Math.Min(x1, cr.R) - Math.Max(0, x0), ch = y1 - Math.Max(0, y0);
        if (cw < 8 || ch < 8 || cx + cw > W || cy + ch > H) { outl.Add(""); continue; }
        using (var bm = new Bitmap(W, H)) {
          using (var g = Graphics.FromImage(bm)) { IntPtr dc = g.GetHdc(); PrintWindow(top, dc, 2); g.ReleaseHdc(dc); }
          using (var cut = bm.Clone(new Rectangle(cx, cy, cw, ch), bm.PixelFormat)) using (var ms = new System.IO.MemoryStream()) { cut.Save(ms, System.Drawing.Imaging.ImageFormat.Png); outl.Add(Convert.ToBase64String(ms.ToArray())); }
        }
      }
      Send(re, 0xB1, IntPtr.Zero, IntPtr.Zero); Send(re, 0xB7, IntPtr.Zero, IntPtr.Zero);
    } finally { VirtualFreeEx(ph, mem, 0, 0x8000); CloseHandle(ph); }
    return outl;
  }
}
"@
  }
  try{ return @([SdtReImg]::Imgs($top,$re)) }catch{ $script:goeErr+=" img: $($_.Exception.Message)"; return @() }
}
function Goe-ReRuns($h){
  # RichEdit 본문: 글자마다 EM_GETCHARFORMAT(메신저 프로세스 메모리에 CHARFORMAT2W)으로 색·굵기·크기 읽기
  if(-not ('SdtRe' -as [type])){
    Add-Type -TypeDefinition @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class SdtRe {
  [DllImport("user32.dll", EntryPoint="SendMessageW")] static extern IntPtr Send(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode, EntryPoint="SendMessageW")] static extern IntPtr SendSb(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr VirtualAllocEx(IntPtr h, IntPtr a, int n, int t, int p);
  [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(IntPtr h, IntPtr a, int n, int t);
  [DllImport("kernel32.dll")] static extern bool WriteProcessMemory(IntPtr h, IntPtr a, byte[] b, int n, out IntPtr w);
  [DllImport("kernel32.dll")] static extern bool ReadProcessMemory(IntPtr h, IntPtr a, byte[] b, int n, out IntPtr r);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  public static double Zoom = 1;
  public static List<object[]> Runs(IntPtr h, out string err) {
    err = ""; var outl = new List<object[]>();
    int len = (int)Send(h, 0x0E, IntPtr.Zero, IntPtr.Zero); if (len <= 0) { err = "len0"; return outl; }
    var sb = new StringBuilder(len + 2); SendSb(h, 0x0D, (IntPtr)(len + 1), sb);
    string t = sb.ToString().Replace("\r\n", "\r"); if (t.Length > 6000) t = t.Substring(0, 6000);
    uint pid; GetWindowThreadProcessId(h, out pid); IntPtr ph = OpenProcess(0x38, false, pid); if (ph == IntPtr.Zero) { err = "open"; return outl; }
    IntPtr mem = VirtualAllocEx(ph, IntPtr.Zero, 256, 0x3000, 4); IntPtr n;
    try {
      byte[] cf = new byte[116]; BitConverter.GetBytes(116).CopyTo(cf, 0);
      string cur = null; var acc = new StringBuilder(); int pc = 0, pb = 0, ps = 0;
      for (int i = 0; i < t.Length; i++) {
        BitConverter.GetBytes(0xC0000001u).CopyTo(cf, 4);
        WriteProcessMemory(ph, mem, cf, 116, out n);
        Send(h, 0xB1, (IntPtr)i, (IntPtr)(i + 1));
        Send(h, 0x043A, (IntPtr)1, mem);
        byte[] r = new byte[116]; ReadProcessMemory(ph, mem, r, 116, out n);
        uint eff = BitConverter.ToUInt32(r, 8); int ht = BitConverter.ToInt32(r, 12); int col = BitConverter.ToInt32(r, 20);
        int c = (eff & 0x40000000u) != 0 ? 0 : col, b = (eff & 1u) != 0 ? 700 : 400, s = ht / 2;
        string k = c + "|" + b + "|" + s;
        if (k != cur && acc.Length > 0) { outl.Add(new object[] { acc.ToString().Replace("\r", "\n"), pc, pb, ps / 10.0 }); acc.Clear(); }
        cur = k; pc = c; pb = b; ps = s; acc.Append(t[i]);
      }
      if (acc.Length > 0) outl.Add(new object[] { acc.ToString().Replace("\r", "\n"), pc, pb, ps / 10.0 });
      Send(h, 0xB1, IntPtr.Zero, IntPtr.Zero);
      byte[] z = new byte[8]; WriteProcessMemory(ph, mem + 128, z, 8, out n); Send(h, 0x04E0, mem + 128, mem + 132); ReadProcessMemory(ph, mem + 128, z, 8, out n);
      int zn = BitConverter.ToInt32(z, 0), zd = BitConverter.ToInt32(z, 4); Zoom = (zn > 0 && zd > 0) ? (double)zn / zd : 1;
    } finally { VirtualFreeEx(ph, mem, 0, 0x8000); CloseHandle(ph); }
    return outl;
  }
}
"@
  }
  $e=''; [SdtRe]::Zoom=1; $L=[SdtRe]::Runs($h,[ref]$e); $script:goeZoom=[SdtRe]::Zoom
  $runs=New-Object System.Collections.ArrayList
  foreach($x in $L){ [void]$runs.Add([ordered]@{ t=[string]$x[0]; c=[int]$x[1]; b=[int]$x[2]; s=[double]$x[3] }) }
  return $runs
}
function Goe-Runs($h){
  if([GoeW]::Cls($h) -match 'RichEdit|RICHEDIT'){ try{ $rr=@(Goe-ReRuns $h); if($rr.Count){ return $rr } }catch{ $script:goeErr="re: $($_.Exception.Message)" } }
  $runs=New-Object System.Collections.ArrayList
  try{
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $el=[System.Windows.Automation.AutomationElement]::FromHandle($h)
    $tp=$el.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern)
    $U=[System.Windows.Automation.Text.TextUnit]::Format
    $TP=[System.Windows.Automation.TextPattern]
    $r=$tp.DocumentRange.Clone()
    [void]$r.MoveEndpointByRange([System.Windows.Automation.Text.TextPatternRangeEndpoint]::End,$r,[System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start)
    for($i=0;$i -lt 400;$i++){
      $r.ExpandToEnclosingUnit($U)
      $t=$r.GetText(20000)
      if($t){
        $c=$r.GetAttributeValue($TP::ForegroundColorAttribute); $b=$r.GetAttributeValue($TP::FontWeightAttribute); $z=$r.GetAttributeValue($TP::FontSizeAttribute)
        $o=[ordered]@{ t=$t }
        if($c -is [int]){ $o.c=$c }; if($b -is [int]){ $o.b=$b }; if($z -is [double]){ $o.s=[math]::Round($z,1) }
        [void]$runs.Add($o)
      }
      if($r.Move($U,1) -lt 1){ break }
    }
  } catch {}
  return $runs
}
# 발신자 수신자 첨부 칸은 스크롤해야 다 보임 → 끝까지 내려 가며 읽고 다시 맨 위로
function Goe-OcrAll($w,$c,$q){
  $all=New-Object System.Collections.ArrayList; $prev=''
  $sr=New-Object GoeW+RECT; [void][GoeW]::GetWindowRect($c,[ref]$sr); $lp=[IntPtr]((((($sr.T+$sr.B)/2) -band 0xFFFF) -shl 16) -bor ((($sr.L+$sr.R)/2) -band 0xFFFF))
  for($i=0;$i -lt 20;$i++){
    $L=@(Goe-Ocr $w $q.x $q.y $q.w $q.h); $key=($L -join '|')
    if($i -gt 0 -and $key -eq $prev){ break }
    foreach($t in $L){ if(-not $all.Contains($t)){ [void]$all.Add($t) } }
    $prev=$key
    [void][GoeW]::PostMessage($c,0x020A,[IntPtr]((-120) -shl 16),$lp); [void][GoeW]::Send($c,0x115,[IntPtr]1,[IntPtr]::Zero)
    Start-Sleep -Milliseconds 250
  }
  for($i=0;$i -lt 25;$i++){ [void][GoeW]::PostMessage($c,0x020A,[IntPtr](120 -shl 16),$lp) }; [void][GoeW]::Send($c,0x115,[IntPtr]6,[IntPtr]::Zero)
  return $all
}
function Goe-Read($known) {
  $ids=@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match '^(AtMessenger|PostIt)' } | ForEach-Object { [uint32]$_.Id })
  $out=New-Object System.Collections.ArrayList
  if(-not $ids.Count){ return @() }
  foreach($w in [GoeW]::Tops()){
    if(-not [GoeW]::IsWindowVisible($w)){ continue }
    [uint32]$pid0=0; [void][GoeW]::GetWindowThreadProcessId($w,[ref]$pid0); if($ids -notcontains $pid0){ continue }
    if([GoeW]::Cls($w) -like '*MainWnd*'){ continue }
    $k=@{}; foreach($c in [GoeW]::Kids($w)){ $d=[GoeW]::GetDlgCtrlID($c); if(@(1016,1017,1018,1019) -contains $d -and -not $k.ContainsKey($d)){ $k[$d]=$c } }
    if(-not $k.ContainsKey(1016)){ continue }
    $wr=New-Object GoeW+RECT; [void][GoeW]::GetWindowRect($w,[ref]$wr)
    $rc={ param($c) $q=New-Object GoeW+RECT; [void][GoeW]::GetWindowRect($c,[ref]$q); @{ x=$q.L-$wr.L; y=$q.T-$wr.T; w=$q.R-$q.L; h=$q.B-$q.T } }
    $br=& $rc $k[1016]
    $script:goeErr=''
    $bh=$k[1016]; foreach($c in [GoeW]::Kids($bh)){ if([GoeW]::Cls($c) -match 'RichEdit|RICHEDIT'){ $bh=$c; break } }
    $bt=[GoeW]::Text($bh); $st=($bt -replace '\s','')
    if($known -and $st.Length -ge 6 -and ($known -contains $st.Substring(0,[math]::Min(30,$st.Length)))){ [void]$out.Add([ordered]@{ body=$bt; skip=$true }); continue }
    $script:goeZoom=1
    $o=[ordered]@{ hwnd=[int64]$w; cls=([GoeW]::Cls($k[1016])+' / '+[GoeW]::Cls($bh)); body=[GoeW]::Text($bh); runs=(ConvertTo-Json -InputObject @(Goe-Runs $bh) -Compress -Depth 3) }
    $o.imgs=@(Goe-Imgs $w $bh)
    $o.zoom=$script:goeZoom; $o.err=$script:goeErr; $o.br="$($br.x),$($br.y),$($br.w),$($br.h)"
    $o.head=@(Goe-Ocr $w 0 24 ($wr.R-$wr.L) ([math]::Max(0,$br.y-24)))
    foreach($p in @(@(1017,'from'),@(1018,'files'),@(1019,'to'))){ if($k.ContainsKey($p[0])){ $q=& $rc $k[$p[0]]; $o[$p[1]]=@(Goe-OcrAll $w $k[$p[0]] $q) } }
    [void]$out.Add($o)
  }
  return $out
}

# Claude 구독 로그인(2026-12-17): 검은 창 없이 'claude auth login'을 숨겨 실행 → 브라우저만 열리고, 거기서 승인하면 스스로 끝남
# 계정 1은 원래 폴더, 2·3은 ~/.claude-sdt2 … (desktop/main.js의 aiProfDir과 같게)
function Ai-LoginStart([int]$n) {
  if ($script:aiLg -and -not $script:aiLg.p.HasExited) { try { & taskkill.exe /PID $script:aiLg.p.Id /T /F 2>&1 | Out-Null } catch {} }
  $hm = [Environment]::GetFolderPath('UserProfile')
  $si = New-Object System.Diagnostics.ProcessStartInfo
  $si.FileName = 'cmd.exe'; $si.Arguments = '/d /c claude auth login --claudeai'; $si.WorkingDirectory = $hm
  $si.UseShellExecute = $false; $si.CreateNoWindow = $true
  # 표준 입력을 따로 줌: 안 그러면 싯다르타가 이 도우미에 보내는 명령을 로그인 프로그램이 가로챔
  $si.RedirectStandardInput = $true; $si.RedirectStandardOutput = $true; $si.RedirectStandardError = $true
  $sep = [IO.Path]::PathSeparator
  $si.EnvironmentVariables['PATH'] = (@($env:PATH, (Join-Path $hm '.local\bin'), (Join-Path "$env:APPDATA" 'npm'), (Join-Path $hm '.claude\local'), (Join-Path $hm 'AppData\Local\Programs\claude')) -join $sep)
  $si.EnvironmentVariables['NO_COLOR'] = '1'
  $dir = $null
  if ($n -gt 1) { $dir = Join-Path $hm ('.claude-sdt' + $n); [void][IO.Directory]::CreateDirectory($dir); $si.EnvironmentVariables['CLAUDE_CONFIG_DIR'] = $dir }
  $p = [System.Diagnostics.Process]::Start($si)
  $script:aiLg = @{ p = $p; n = $n; dir = $dir; so = $p.StandardOutput.ReadToEndAsync(); se = $p.StandardError.ReadToEndAsync() }
}
function Ai-LoginState {
  $g = $script:aiLg
  if (-not $g) { return @{ state = 'none' } }
  if (-not $g.p.HasExited) { return @{ state = 'wait' } }
  if ($g.p.ExitCode -ne 0) { $e = ''; try { $e = ("$($g.se.Result)" + "$($g.so.Result)") -replace 'https?://\S+', '' } catch {}; return @{ state = 'fail'; error = $e.Trim() } }
  # 어느 계정으로 로그인됐는지(브라우저에 다른 계정이 열려 있으면 그 계정으로 됨)
  $mail = ''
  try { $cf = if ($g.dir) { Join-Path $g.dir '.claude.json' } else { Join-Path ([Environment]::GetFolderPath('UserProfile')) '.claude.json' }
    $mail = "$(([IO.File]::ReadAllText($cf) | ConvertFrom-Json).oauthAccount.emailAddress)" } catch {}
  return @{ state = 'ok'; email = $mail }
}
function Run-Cmd($m) {
  # 창 위치만 다루는 명령은 한글 프로그램을 새로 띄우지 않음
  if (@('place', 'embed', 'embedChild', 'embHide', 'unembed', 'away', 'goeSend', 'goeRead', 'ocr', 'appIcon', 'aiLogin', 'aiLoginState', 'aiLoginStop') -notcontains $m.cmd) { $h = Get-Hwp }
    switch ($m.cmd) {
    'aiLogin' { Ai-LoginStart ([int]$m.n); Reply $m.id $true @{ opened = $true } $null }
    'aiLoginState' { Reply $m.id $true (Ai-LoginState) $null }
    'aiLoginStop' { if ($script:aiLg -and -not $script:aiLg.p.HasExited) { try { & taskkill.exe /PID $script:aiLg.p.Id /T /F 2>&1 | Out-Null } catch {} }; $script:aiLg = $null; Reply $m.id $true @{} $null }
    'ocr' { Reply $m.id $true (Ocr-Image "$($m.b64)") $null }
    'goeRead' { Reply $m.id $true @{ wins = @(Goe-Read @($m.known)) } $null }
    'appIcon' {
      # 프로그램을 다시 설치하지 않고 아이콘 바꾸기: 웹에서 받은 .ico를 저장 → 바탕화면·시작 메뉴·작업 표시줄 바로가기 아이콘을 그걸로,
      # 지금 떠 있는 싯다르타 창 아이콘도 바로 바꿈(창 아이콘은 켤 때마다 다시 보냄)
      $dir = Join-Path $env:LOCALAPPDATA 'Siddhartha'; New-Item -ItemType Directory -Force $dir | Out-Null
      $ico = Join-Path $dir ('app-' + "$($m.ver)" + '.ico')
      if (-not (Test-Path $ico)) { [IO.File]::WriteAllBytes($ico, [Convert]::FromBase64String("$($m.b64)")) }
      $n = 0; $sh = New-Object -ComObject WScript.Shell
      $places = @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:PUBLIC 'Desktop'), [Environment]::GetFolderPath('Programs'), (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned'))
      foreach ($p in $places) {
        if (-not (Test-Path $p)) { continue }
        Get-ChildItem $p -Filter *.lnk -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
          try {
            $l = $sh.CreateShortcut($_.FullName)
            if (($l.TargetPath -like '*싯다르타*.exe') -or ($l.TargetPath -like '*siddhartha*.exe')) {
              if ($l.IconLocation -ne "$ico,0") { $l.IconLocation = "$ico,0"; $l.Save(); $n++ }
            }
          } catch {}
        }
      }
      if (-not ('SdtIco' -as [type])) {
        Add-Type @"
using System;using System.Runtime.InteropServices;
public static class SdtIco{
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern IntPtr LoadImage(IntPtr h,string n,uint t,int cx,int cy,uint f);
 [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
}
"@
      }
      $big = [SdtIco]::LoadImage([IntPtr]::Zero, $ico, 1, 256, 256, 0x10); $small = [SdtIco]::LoadImage([IntPtr]::Zero, $ico, 1, 32, 32, 0x10)
      $w = 0
      Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*싯다르타*' -and $_.ProcessName -notmatch '^(chrome|msedge|powershell)$' } | ForEach-Object {
        [void][SdtIco]::SendMessage($_.MainWindowHandle, 0x80, [IntPtr]1, $big); [void][SdtIco]::SendMessage($_.MainWindowHandle, 0x80, [IntPtr]0, $small); $w++
      }
      if ($n -gt 0) { try { Start-Process ie4uinit.exe -ArgumentList '-show' -WindowStyle Hidden } catch {} }
      Reply $m.id $true @{ shortcuts = $n; windows = $w } $null
    }
    'goeSend' {
      # {when:'2026-10-27', hour, min, org, names:[], title, body} → 쪽지 하나를 그날 그 시각으로 예약 전송
      $script:goeLog = ''
      $d = [datetime]::ParseExact($m.when, 'yyyy-MM-dd', $null)
      SendOne $d @($m.names) "$($m.title)" "$($m.body)" "$($m.org)" ([int]$m.hour) ([int]$m.min)
      Reply $m.id $true @{ sent = $m.when } $null
    }
    'ping'   { Reply $m.id $true @{ version = "$($h.Version)" } $null }
    'open'   { [void]$h.Open($m.path, 'HWPX', 'forceopen:true;lock:false'); try { $h.XHwpWindows.Item(0).Visible = $true } catch {}; try { [void](Show-HiddenHwp ([IO.Path]::GetFileNameWithoutExtension("$($m.path)"))) } catch {}; Fit-Width $h; Reply $m.id $true @{ path = $m.path } $null }
    'openPath' { [void]$h.Open($m.path, '', 'forceopen:true;lock:false'); try { $h.XHwpWindows.Item(0).Visible = $true } catch {}; try { [void](Show-HiddenHwp ([IO.Path]::GetFileNameWithoutExtension("$($m.path)"))) } catch {}; Reply $m.id $true @{ path = $m.path } $null }
    'reload' {
      # 같은 문서를 새 내용으로 바꿔 끼움 (한글에서 직접 고친 건 사라짐)
      try { [void]$h.Clear(1) } catch {}
      [void]$h.Open($m.path, 'HWPX', 'forceopen:true;lock:false')
      Reply $m.id $true @{ path = $m.path } $null
    }
    'info'   { Reply $m.id $true @{ path = "$($h.Path)"; pages = $h.PageCount } $null }
    'text'   {
      $t = ''
      foreach ($f in @('UNICODE', 'TEXT')) { try { $t = "$($h.GetTextFile($f, ''))" } catch {}; if ($t.Trim()) { break } }
      Reply $m.id $true @{ text = $t } $null
    }
    'replace' {
      $done = @()
      foreach ($r in $m.pairs) {
        if (Do-Find $h $r.find) { [void](Do-Replace $h $r.find $r.replace); $done += ((-not (Do-Find $h $r.find)) -or ($r.replace -like "*$($r.find)*")) }
        else { $done += $false }
      }
      Reply $m.id $true @{ done = $done } $null
    }
    'insert' {
      $act = $h.HAction; $p = $h.HParameterSet.HInsertText
      [void]$act.GetDefault('InsertText', $p.HSet); $p.Text = $m.text
      [void]$act.Execute('InsertText', $p.HSet)
      Reply $m.id $true @{} $null
    }
    'paras' {
      # 문서 전체를 훑어 문단마다 위치(목록 l, 문단 p)와 글을 돌려줌 — 표 칸 안 문단도 포함
      $l0 = 0; $p0 = 0; $o0 = 0; try { $h.GetPos([ref]$l0, [ref]$p0, [ref]$o0) } catch {}
      $map = [ordered]@{}; $ctrlKeys = @{}
      [void]$h.InitScan(7, 0x77, 0, 0, -1, -1)
      $guard = 0
      while ($guard -lt 200000) {
        $guard++
        $t = ''; $st = $h.GetText([ref]$t)
        if ($st -le 1 -or $st -ge 100) { break }
        [void]$h.MovePos(201, 0, 0)
        $l = 0; $pp = 0; $o = 0; $h.GetPos([ref]$l, [ref]$pp, [ref]$o)
        $k = "$l,$pp"
        if (-not $map.Contains($k)) { $map[$k] = @{ l = $l; p = $pp; t = '' } }
        if ($st -eq 2) { $map[$k].t += $t }
        elseif ($st -eq 4) { $ctrlKeys[$k] = 1 }
      }
      try { $h.ReleaseScan() } catch {}
      try { [void]$h.SetPos($l0, $p0, $o0) } catch {}
      $list = @(); foreach ($k in $map.Keys) { $v = $map[$k]; $list += @{ l = $v.l; p = $v.p; t = ($v.t -replace "`r|`n", ''); c = [bool]$ctrlKeys[$k] } }
      Reply $m.id $true @{ list = $list } $null
    }
    'setPara' {
      # 한 문단을 새 글로 바꿈. typing이면 몇 글자씩 나눠 넣어 써지는 모습이 보이게. 여러 줄이면 문단을 나눔
      $ok = [bool]$h.SetPos([int]$m.l, [int]$m.p, 0)
      if (-not $ok) { Reply $m.id $false $null '자리를 찾지 못했어요.'; return }
      # 문단 끝 위치를 알아내 그 문단 글 전체를 골라 지움 (지우지 않고 앞에 덧붙던 문제)
      [void]$h.MovePos(7, 0, 0)
      $l2 = 0; $p2 = 0; $e = 0; $h.GetPos([ref]$l2, [ref]$p2, [ref]$e)
      $cleared = $true
      if ($l2 -eq [int]$m.l -and $p2 -eq [int]$m.p -and $e -gt 0) {
        [void]$h.SetPos([int]$m.l, [int]$m.p, 0)
        $sel = $false; try { $sel = [bool]$h.SelectText([int]$m.p, 0, [int]$m.p, $e) } catch {}
        if (-not $sel) { [void]$h.SetPos([int]$m.l, [int]$m.p, 0); try { [void]$h.Run('MoveSelParaEnd'); $sel = $true } catch {} }
        try { [void]$h.Run('Delete') } catch { $cleared = $false }
        $l3 = 0; $p3 = 0; $o3 = 0; $h.GetPos([ref]$l3, [ref]$p3, [ref]$o3); [void]$h.MovePos(7, 0, 0); $l4 = 0; $p4 = 0; $e4 = 0; $h.GetPos([ref]$l4, [ref]$p4, [ref]$e4)
        if ($e4 -gt 0) { $cleared = $false }
        [void]$h.SetPos([int]$m.l, [int]$m.p, 0)
      }
      if (-not $cleared) { Reply $m.id $false $null '원래 글을 지우지 못했어요.'; return }
      # 쓰는 자리가 한글 화면에 보이게 (커서 이동 명령을 한 번 실행하면 화면이 따라감)
      try { [void]$h.Run('MoveParaBegin') } catch {}
      $act = $h.HAction; $ia = $h.HParameterSet.HInsertText
      $lines = ([string]$m.text) -split "`n"
      for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($i -gt 0) { [void]$h.Run('BreakPara') }
        $line = $lines[$i]
        $step = if ($m.typing) { 3 } else { [Math]::Max(1, $line.Length) }
        for ($j = 0; $j -lt $line.Length; $j += $step) {
          [void]$act.GetDefault('InsertText', $ia.HSet); $ia.Text = $line.Substring($j, [Math]::Min($step, $line.Length - $j))
          [void]$act.Execute('InsertText', $ia.HSet)
          if ($m.typing) { Start-Sleep -Milliseconds 15 }
        }
      }
      Reply $m.id $true @{ added = [int]($lines.Count - 1); cleared = $cleared } $null
    }
    'close' {
      # 열린 문서를 저장하고 모두 닫음 (계획안 밖으로 나가거나 다른 계획안으로 바꿀 때)
      $n = 1; try { $n = [int]$h.XHwpDocuments.Count } catch {}
      for ($i = $n - 1; $i -ge 0; $i--) {
        try { $d = $h.XHwpDocuments.Item($i); try { $d.SetActive_XHwpDocument() } catch {}
          $mod = $false; try { $mod = [bool]$h.IsModified } catch {}
          if ($mod -and "$($h.Path)") { [void]$h.Save($true) }
          if ($i -gt 0) { [void]$d.Close($false) } } catch {}
      }
      try { [void]$h.Clear(1) } catch {}
      Reply $m.id $true @{} $null
    }
    'findSel' {
      # 글을 찾아 골라 둠 → 한글 화면이 그 자리로 감
      $ok = $false
      try { [void]$h.MovePos(2, 0, 0); $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
        [void]$act.GetDefault('ForwardFind', $p.HSet); $p.FindString = $m.text; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
        $ok = [bool]$act.Execute('ForwardFind', $p.HSet) } catch {}
      Reply $m.id $true @{ ok = $ok } $null
    }
    'snap' {
      # 지금 한글 문서를 hwpx로 저장하고 그 내용을 돌려줌 (한글 파일이면 같은 이름의 hwpx로 바꿔 저장)
      $f = "$($h.Path)"
      # 지금 문서에 경로가 없으면(새 문서 등) 임시 파일로 저장해 읽음. 다른 문서로 바꾸거나 다른 파일을 열지 않음
      if (-not $f) {
        $dir = Join-Path $env:TEMP 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
        $f = Join-Path $dir ('문서~' + [DateTime]::Now.Ticks + '.hwpx')
        try { [void]$h.SaveAs($f, 'HWPX', '') } catch {}
        if (-not (Test-Path -LiteralPath $f)) { Reply $m.id $false $null '한글 문서를 읽지 못했어요.'; return }
      }
      if ($f -notmatch '\.hwpx$') { $f = [IO.Path]::ChangeExtension($f, '.hwpx'); [void]$h.SaveAs($f, 'HWPX', '') }
      else { $mod = $true; try { $mod = [bool]$h.IsModified } catch {}; if ($mod) { [void]$h.Save($true) } }
      # 한글이 파일을 잠가 두면 그대로 읽을 수 없음 → 같이 읽기로 열고, 그래도 안 되면 임시 파일로 저장해 읽은 뒤 원래 이름으로 되돌려 저장
      $bytes = $null
      try { $fs = [IO.File]::Open($f, 'Open', 'Read', 'ReadWrite'); try { $ms = New-Object IO.MemoryStream; $fs.CopyTo($ms); $bytes = $ms.ToArray() } finally { $fs.Close() } } catch {}
      if (-not $bytes) {
        $dir = Join-Path $env:TEMP 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
        $t = Join-Path $dir ('snap~' + [DateTime]::Now.Ticks + '.hwpx')
        [void]$h.SaveAs($t, 'HWPX', '')
        $bytes = [IO.File]::ReadAllBytes($t)
        [void]$h.SaveAs($f, 'HWPX', '')
        try { Remove-Item $t -Force } catch {}
      }
      Reply $m.id $true @{ path = $f; b64 = [Convert]::ToBase64String($bytes) } $null
    }
    'typeMark' {
      # 표시(⟪1⟫ 등)를 찾아 그 자리에 글을 몇 글자씩 써 넣음 → 쓰는 자리로 화면이 따라가며 채워지는 게 보임
      $done = @()
      foreach ($r in $m.pairs) {
        $ok = $false
        try {
          [void]$h.MovePos(2, 0, 0)
          $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
          [void]$act.GetDefault('ForwardFind', $p.HSet)
          $p.FindString = $r.find; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
          if ([bool]$act.Execute('ForwardFind', $p.HSet)) {
            [void]$h.Run('Delete')
            $ia = $h.HParameterSet.HInsertText; $line = [string]$r.replace
            for ($j = 0; $j -lt $line.Length; $j += 3) {
              [void]$act.GetDefault('InsertText', $ia.HSet); $ia.Text = $line.Substring($j, [Math]::Min(3, $line.Length - $j))
              [void]$act.Execute('InsertText', $ia.HSet); Start-Sleep -Milliseconds 15
            }
            $ok = $true
          }
        } catch {}
        $done += $ok
      }
      Reply $m.id $true @{ done = $done } $null
    }
    'fillAfter' {
      # 표에서 이름 칸(예: '사례명')을 찾아 그 옆(또는 아래) 칸에 글을 넣음. 칸에 있던 글은 바꿔 씀
      $done = @()
      foreach ($r in $m.pairs) {
        $ok = $false
        try {
          $h.MovePos(2) | Out-Null
          $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
          [void]$act.GetDefault('ForwardFind', $p.HSet)
          $p.FindString = $r.label; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1
          if ([bool]$act.Execute('ForwardFind', $p.HSet)) {
            [void]$h.Run('Cancel')
            if ($r.dir -eq 'down') { [void]$h.Run('TableLowerCell') } else { [void]$h.Run('TableRightCell') }
            [void]$h.Run('MoveListBegin'); [void]$h.Run('MoveSelListEnd'); try { [void]$h.Run('Delete') } catch {}
            $ia = $h.HParameterSet.HInsertText
            [void]$act.GetDefault('InsertText', $ia.HSet); $ia.Text = ($r.text -replace "`n", "`r`n")
            [void]$act.Execute('InsertText', $ia.HSet)
            $ok = $true
          }
        } catch {}
        $done += $ok
      }
      Reply $m.id $true @{ done = $done } $null
    }
    'place' {
      # 한글 창을 화면 오른쪽에 붙임 (싯다르타는 왼쪽)
      $w = [IntPtr]::Zero
      for ($k = 0; $k -lt 20 -and $w -eq [IntPtr]::Zero; $k++) { $w = Get-HwpWindow; if ($w -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 250 } }
      if ($w -eq [IntPtr]::Zero) { Reply $m.id $false $null '한글 창을 찾지 못했어요.' }
      else {
        [void][SdtWin]::ShowWindow($w, 9)
        [void][SdtWin]::SetWindowPos($w, [IntPtr]::Zero, [int]$m.x, [int]$m.y, [int]$m.w, [int]$m.h, 0x0040)
        Reply $m.id $true @{} $null
      }
    }
    'embed' {
      # 한글 창을 싯다르타 창 안의 빈 칸 위에 딱 맞춰 붙임 (제목 표시줄을 없애고, 싯다르타 창에 딸린 창으로)
      # 예전에 자식 창으로 넣어 둔 한글이 있으면 먼저 빼냄 (자식 창은 싯다르타 화면에 가려 안 보임)
      if (-not $script:kidScanned) { $script:kidScanned = $true; try { $kc = Find-ChildHwp; if ($kc -ne [IntPtr]::Zero) { Restore-Win $kc; if ($script:embedded -eq $kc) { $script:embedded = [IntPtr]::Zero } } } catch {} }
      $w = $script:embedded
      # 붙여 둔 창이 지금 문서의 창이 아니면 원래대로 돌려놓고 맞는 창을 다시 찾음
      $tNow = [Environment]::TickCount
      if ($m.title -and $w -ne [IntPtr]::Zero -and [SdtWin]::IsWindow($w) -and ($m.force -or [Math]::Abs($tNow - [int]$script:titleAt) -gt 1500) -and ($script:titleAt = $tNow) -and -not (Get-WinTitle $w).Contains([string]$m.title)) {
        $want = Get-HwpWindow $m.title
        if ($want -ne [IntPtr]::Zero -and $want -ne $w) { Restore-Win $w; $w = [IntPtr]::Zero; $script:embedded = [IntPtr]::Zero }
      }
      if ($w -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($w)) {
        $w = [IntPtr]::Zero
        for ($k = 0; $k -lt 20 -and $w -eq [IntPtr]::Zero; $k++) { $w = Get-HwpWindow $m.title; if ($w -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 250 } }
        # 예전에 제목줄 없이 남은 다른 한글 창은 원래 창으로
        Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero -and $_.MainWindowHandle -ne $w } | ForEach-Object { if (([Int64][SdtWin]::GetLong($_.MainWindowHandle, -16) -band [Int64]0x00C00000) -eq 0) { Restore-Win $_.MainWindowHandle } }
        if ($w -eq [IntPtr]::Zero) { Reply $m.id $false $null '한글 창을 찾지 못했어요.'; return }
        $script:oldStyle = [SdtWin]::GetLong($w, -16)
        $st = ([Int64]$script:oldStyle -band (-bnot [Int64]0x00CF0000)) -bor [Int64]0x00040000   # 제목줄·최소/최대 버튼은 빼고, 크기 조절 테두리는 남김
        [void][SdtWin]::SetLong($w, -16, [IntPtr]$st)
        $own = Get-OwnWindow
        if ($own -ne [IntPtr]::Zero) { [void][SdtWin]::SetLong($w, -8, $own) }
        [void][SdtWin]::ShowWindow($w, 9)
        $script:embedded = $w
      }
      $x = [int]$m.x; $y = [int]$m.y
      if ($m.rel) {
        # 싯다르타 창 안쪽(내용 영역) 기준 위치 → 실제 화면 위치 (여러 모니터·배율에서도 맞게)
        if ($script:own -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($script:own)) { $script:own = Get-OwnWindow }
        if ($script:own -ne [IntPtr]::Zero) { $pt = New-Object SdtWin+PT; $pt.X = [int]$m.rx; $pt.Y = [int]$m.ry; if ([SdtWin]::ClientToScreen($script:own, [ref]$pt)) { $x = $pt.X; $y = $pt.Y } }
      }
      $mh = [int]$m.h
      $cut = [Math]::Max(0, [int]("0$($m.cut)"))
      if ($cut -gt 0) { $y = $y - $cut; $mh = $mh + $cut }
      if ($m.full -and $script:own -ne [IntPtr]::Zero) {
        # 맨 위: 싯다르타 창의 제목줄까지 덮음 (보이는 창 테두리 기준)
        $fr = New-Object SdtWin+RC
        if ([SdtWin]::DwmGetWindowAttribute($script:own, 9, [ref]$fr, 16) -ne 0) { [void][SdtWin]::GetWindowRect($script:own, [ref]$fr) }
        if ($fr.T -lt $y) { $mh = $mh + ($y - $fr.T); $y = $fr.T }
      }
      # 이미 그 자리면 건드리지 않음 (한글을 쓰는 중에 깜빡이거나 막히지 않게)
      $rc = New-Object SdtWin+RC; [void][SdtWin]::GetWindowRect($w, [ref]$rc)
      $same = ($rc.L -eq $x -and $rc.T -eq $y -and ($rc.R - $rc.L) -eq [int]$m.w -and ($rc.B - $rc.T) -eq $mh)
      # 선생님이 한글 창 가장자리를 끌어 크기를 바꿨으면 되돌리지 않고 그 크기를 알려 줌 → 싯다르타가 칸 너비를 맞춤
      $ls = $script:lastSet
      if (-not $same -and $ls -and $w -eq $ls.w -and $rc.T -eq $ls.T -and $rc.B -eq $ls.B -and ($rc.R - $rc.L) -ne ($ls.R - $ls.L) -and -not $m.force) {
        $script:lastSet = @{ w = $w; L = $rc.L; T = $rc.T; R = $rc.R; B = $rc.B }
        Reply $m.id $true @{ user = $true; L = $rc.L; R = $rc.R; x = $x; w = [int]$m.w } $null; return
      }
      if (-not $same) { [void][SdtWin]::SetWindowPos($w, [IntPtr]::Zero, $x, $y, [int]$m.w, $mh, 0x0020 -bor 0x0040 -bor 0x0010) }
      # 제목줄 자르기: 창 안에서 위쪽 cut만큼을 보이지 않게 (크기가 바뀌면 다시)
      # hole: 싯다르타 버튼(창 분리)이 비쳐 보이고 눌리도록 한글 창에 뚫는 작은 구멍 (창 기준 좌표)
      $hx = [int]("0$($m.hx)"); $hy = [int]("0$($m.hy)"); $hw = [int]("0$($m.hw)"); $hh = [int]("0$($m.hh)")
      $rk = "$w|$cut|$($m.w)|$mh|$hx|$hy|$hw|$hh"
      if ($script:rgn -ne $rk) {
        if ($cut -gt 0 -or ($hw -gt 0 -and $hh -gt 0)) {
          $rg = [SdtWin]::CreateRectRgn(0, $cut, [int]$m.w, $mh)
          if ($hw -gt 0 -and $hh -gt 0) { $ho = [SdtWin]::CreateRectRgn($hx, $hy, $hx + $hw, $hy + $hh); [void][SdtWin]::CombineRgn($rg, $rg, $ho, 4); [void][SdtWin]::DeleteObject($ho) }
          [void][SdtWin]::SetWindowRgn($w, $rg, $true)
        } else { [void][SdtWin]::SetWindowRgn($w, [IntPtr]::Zero, $true) }
        $script:rgn = $rk
      }
      $script:lastSet = @{ w = $w; L = $x; T = $y; R = $x + [int]$m.w; B = $y + $mh }
      Reply $m.id $true @{ x = $x; y = $y } $null
    }
    'away' {
      # 계획안 화면을 떠나면: 싯다르타가 연 문서를 저장하고 닫은 뒤 한글 창을 숨김.
      # 프로그램이 다시 켜져서 조종이 끊긴 예전 한글 창(제목에 싯다르타 폴더)도 숨김. 사용자가 직접 연 다른 한글 창은 건드리지 않음
      $n = 0
      $h = $null; if ($script:hwp) { try { [void]$script:hwp.XHwpWindows.Count; $h = $script:hwp } catch { $script:hwp = $null } }
      if ($h) {
        $c = 1; try { $c = [int]$h.XHwpDocuments.Count } catch {}
        for ($i = $c - 1; $i -ge 0; $i--) {
          try { $d = $h.XHwpDocuments.Item($i); try { $d.SetActive_XHwpDocument() } catch {}
            $mod = $false; try { $mod = [bool]$h.IsModified } catch {}
            if ($mod -and "$($h.Path)") { [void]$h.Save($true) }
            if ($i -gt 0) { [void]$d.Close($false) } } catch {}
        }
        try { [void]$h.Clear(1) } catch {}
        try { $h.XHwpWindows.Item(0).Visible = $false } catch {}
        $n++
      }
      if ($script:embedded -ne [IntPtr]::Zero -and [SdtWin]::IsWindow($script:embedded)) { Restore-Win $script:embedded; [void][SdtWin]::ShowWindow($script:embedded, 0) }
      try { $kw = Find-ChildHwp; if ($kw -ne [IntPtr]::Zero) { Restore-Win $kw; [void][SdtWin]::ShowWindow($kw, 0); $n++ } } catch {}
      $script:embedded = [IntPtr]::Zero; $script:lastSet = $null; $script:childAt = ''
      Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | ForEach-Object {
        $t = "$($_.MainWindowTitle)"; $hw = $_.MainWindowHandle
        $noCap = ((([Int64][SdtWin]::GetLong($hw, -16)) -band [Int64]0x00C00000) -ne [Int64]0x00C00000)
        if ($noCap -or $t -match '싯다르타|siddhartha') { if ($noCap) { Restore-Win $hw }; [void][SdtWin]::ShowWindow($hw, 0); $n++ }
      }
      try { $n += Hide-StrayHwp } catch {}
      Reply $m.id $true @{ n = $n } $null
    }
    'embedChild' {
      # 한글 창을 싯다르타 창의 자식 창으로 넣음 → 싯다르타 창과 같이 움직임 (위치는 싯다르타 창 안쪽 좌표 rx, ry)
      $own = $script:own; if ($own -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($own)) { $own = Get-OwnWindow; $script:own = $own }
      if ($own -eq [IntPtr]::Zero) { Reply $m.id $false $null '싯다르타 창을 찾지 못했어요.'; return }
      $w = $script:embedded
      if ($w -ne [IntPtr]::Zero -and (-not [SdtWin]::IsWindow($w) -or ($m.title -and -not (Get-WinTitle $w).Contains([string]$m.title) -and [SdtWin]::GetParent($w) -ne $own))) { $w = [IntPtr]::Zero }
      if ($w -eq [IntPtr]::Zero) { $w = Find-ChildHwp }
      if ($w -eq [IntPtr]::Zero) { for ($k = 0; $k -lt 20 -and $w -eq [IntPtr]::Zero; $k++) { $w = Get-HwpWindow $m.title; if ($w -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 250 } } }
      if ($w -eq [IntPtr]::Zero) { Reply $m.id $false $null '한글 창을 찾지 못했어요.'; return }
      if ([SdtWin]::GetParent($w) -ne $own) {
        $old = [Int64][SdtWin]::GetLong($w, -16)
        if (($old -band [Int64]0x40000000) -eq 0) { $script:oldStyle = [IntPtr]$old }
        $st = ($old -band (-bnot [Int64]0x80CF0000)) -bor [Int64]0x40000000 -bor [Int64]0x04000000   # 팝업·제목줄·테두리 빼고 자식 창(+형제 겹침 방지)
        [void][SdtWin]::SetLong($w, -8, [IntPtr]::Zero)
        [void][SdtWin]::SetLong($w, -16, [IntPtr]$st)
        [void][SdtWin]::SetParent($w, $own)
      }
      $script:embedded = $w
      $rk = "$w|$($m.rx)|$($m.ry)|$($m.w)|$($m.h)"
      if ($m.force -or $script:childAt -ne $rk) {
        [void][SdtWin]::SetWindowPos($w, [IntPtr]::Zero, [int]$m.rx, [int]$m.ry, [int]$m.w, [int]$m.h, 0x0010 -bor 0x0020 -bor 0x0040)
        $script:childAt = $rk
      }
      Reply $m.id $true @{ child = $true } $null
    }
    'preview' {
      # 한글의 미리 보기 화면으로 (거기서 바로 인쇄). 한글 창을 앞으로
      $ok = $false; foreach ($an in @('FilePreview', 'PrintPreview')) { if (-not $ok) { try { $ok = [bool]$h.Run($an) } catch {} } }
      if ($script:embedded -ne [IntPtr]::Zero -and [SdtWin]::IsWindow($script:embedded)) { [void][SdtWin]::SetForegroundWindow($script:embedded) }
      Reply $m.id $true @{ ok = $ok } $null
    }
    'embHide' {
      # 싯다르타 창(설정 등)이 떠 있는 동안 붙여 둔 한글 창을 잠깐 숨김 / 다시 보임 (붙인 상태·제목줄 자르기는 그대로)
      # 붙여 둔 기록이 없어도(새로고침·스크립트 재시작 뒤) 지금 문서 이름으로 한글 창을 찾아 숨김. 숨긴 창은 기억했다가 다시 보임
      $w = $script:embedded
      if ($m.hide) {
        if ($w -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($w)) { $w = Get-HwpWindow $m.title }
        if ($w -ne [IntPtr]::Zero) { [void][SdtWin]::ShowWindow($w, 0); $script:hidW = $w }
      } else {
        if (($w -eq [IntPtr]::Zero -or -not [SdtWin]::IsWindow($w)) -and $script:hidW) { $w = $script:hidW }
        if ($w -ne [IntPtr]::Zero -and [SdtWin]::IsWindow($w)) { [void][SdtWin]::ShowWindow($w, 8) }
        $script:hidW = $null
      }
      Reply $m.id $true @{ ok = ($w -ne [IntPtr]::Zero) } $null
    }
    'unembed' {
      # 붙여 둔 한글 창을 원래 창으로 되돌림 (+hide면 내려 둠). 새로고침으로 기록이 사라져도 제목줄 없는 한글 창은 모두 찾아서 처리
      $ws = @()
      if ($script:embedded -ne [IntPtr]::Zero -and [SdtWin]::IsWindow($script:embedded)) { $ws += $script:embedded }
      try { $kw = Find-ChildHwp; if ($kw -ne [IntPtr]::Zero -and $ws -notcontains $kw) { $ws += $kw } } catch {}
      Get-Process -Name 'Hwp' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | ForEach-Object {
        $hw = $_.MainWindowHandle
        if ((([Int64][SdtWin]::GetLong($hw, -16)) -band [Int64]0x00C00000) -ne [Int64]0x00C00000 -and $ws -notcontains $hw) { $ws += $hw }
      }
      foreach ($w in $ws) {
        [void][SdtWin]::SetWindowRgn($w, [IntPtr]::Zero, $true)
        if ((([Int64][SdtWin]::GetLong($w, -16)) -band [Int64]0x40000000) -ne 0) { [void][SdtWin]::SetParent($w, [IntPtr]::Zero); [void][SdtWin]::SetLong($w, -16, [IntPtr]((([Int64][SdtWin]::GetLong($w, -16)) -band (-bnot [Int64]0x40000000)) -bor [Int64]0x00CF0000)) }
        [void][SdtWin]::SetLong($w, -8, [IntPtr]::Zero)
        if ($w -eq $script:embedded -and $script:oldStyle -ne [IntPtr]::Zero) { [void][SdtWin]::SetLong($w, -16, $script:oldStyle) }
        else { [void][SdtWin]::SetLong($w, -16, [IntPtr](([Int64][SdtWin]::GetLong($w, -16)) -bor 0x00CF0000)) }
        [void][SdtWin]::SetWindowPos($w, [IntPtr]::Zero, 0, 0, 0, 0, 0x0020 -bor 0x0001 -bor 0x0002 -bor 0x0004)
        if ($m.hide) { [void][SdtWin]::ShowWindow($w, 6) }
      }
      $script:embedded = [IntPtr]::Zero; $script:lastSet = $null; $script:rgn = ''; $script:childAt = ''
      Reply $m.id $true @{ n = $ws.Count } $null
    }
    'openB64' {
      # 양식 파일(hwp·hwpx·pdf)을 임시 폴더에 풀어서 한글로 엶 (PDF는 한글이 변환해서 엶)
      $dir = Join-Path $env:TEMP 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $f = Join-Path $dir ($m.name -replace '[\\/:*?"<>|]', ' ')
      [IO.File]::WriteAllBytes($f, [Convert]::FromBase64String($m.b64))
      [void]$h.Open($f, '', 'forceopen:true;versionwarning:false')
      try { $h.XHwpWindows.Item(0).Visible = $true } catch {}
      Reply $m.id $true @{ path = $f } $null
    }
    'toHwpx' {
      # 양식(hwp·pdf)을 한글로 열어 hwpx로 바꿔 돌려줌 (표 모양까지 그대로 읽으려고)
      $dir = Join-Path $env:TEMP 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $f = Join-Path $dir ($m.name -replace '[\\/:*?"<>|]', ' ')
      [IO.File]::WriteAllBytes($f, [Convert]::FromBase64String($m.b64))
      [void]$h.Open($f, '', 'forceopen:true;versionwarning:false')
      $o = Join-Path $dir ([IO.Path]::GetFileNameWithoutExtension($f) + '_sdt.hwpx')
      if (Test-Path $o) { Remove-Item $o -Force }
      [void]$h.SaveAs($o, 'HWPX', '')
      $b = [Convert]::ToBase64String([IO.File]::ReadAllBytes($o))
      try { [void]$h.Clear(1) } catch {}
      Reply $m.id $true @{ b64 = $b } $null
    }
    'saveDocs' {
      # 내 문서\싯다르타 폴더에 hwpx로 저장 (같은 이름이 있으면 덮어씀)
      $dir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) '싯다르타'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $base = ($m.name -replace '[\\/:*?"<>|]', ' ').Trim()
      # 같은 파일이 다른 한글에 열려 잠겨 있으면 저장이 안 되고 임시 폴더 파일로 남음 → 실제로 저장됐는지 확인하고, 안 되면 (2), (3)… 이름으로
      $saved = ''
      foreach ($k in 1..6) {
        $f = Join-Path $dir ($base + $(if ($k -gt 1) { " ($k)" } else { '' }) + '.hwpx')
        try { [void]$h.SaveAs($f, 'HWPX', '') } catch {}
        if ("$($h.Path)" -ieq $f) { $saved = $f; break }
      }
      Reply $m.id $true @{ path = $saved } $null
    }
    'acts' {
      # 표·문단·글꼴 조작: 글을 찾아 그 자리에서 한글 기능을 실행 (find가 비면 문서 전체)
      $done = @()
      $tbl = @{ rowBelow = 'TableInsertLowerRow'; rowAbove = 'TableInsertUpperRow'; colRight = 'TableInsertRightColumn'; colLeft = 'TableInsertLeftColumn'; delRow = 'TableDeleteRow'; delCol = 'TableDeleteColumn' }
      $rsz = @{ wider = 'TableResizeCellRight'; narrower = 'TableResizeCellLeft'; taller = 'TableResizeCellDown'; shorter = 'TableResizeCellUp' }
      foreach ($a in $m.steps) {
        $ok = $false
        try {
          $n = [Math]::Max(1, [Math]::Min(40, [int]("0$($a.n)")))
          $act = $h.HAction; $find = "$($a.find)"
          if ($find) {
            [void]$h.MovePos(2, 0, 0); $p = $h.HParameterSet.HFindReplace
            [void]$act.GetDefault('ForwardFind', $p.HSet); $p.FindString = $find; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
            $hit = [bool]$act.Execute('ForwardFind', $p.HSet)
          } else { $hit = ($a.op -in @('lineSpacing', 'font')); if ($hit) { [void]$h.Run('SelectAll') } }
          if ($hit) {
            if ($tbl.ContainsKey("$($a.op)")) {
              [void]$h.Run('Cancel'); for ($i = 0; $i -lt $n; $i++) { $ok = [bool]$h.Run($tbl["$($a.op)"]) }
            } elseif ($rsz.ContainsKey("$($a.op)")) {
              [void]$h.Run('Cancel'); [void]$h.Run('TableCellBlock'); for ($i = 0; $i -lt $n; $i++) { $ok = [bool]$h.Run($rsz["$($a.op)"]) }; [void]$h.Run('Cancel')
            } elseif ($a.op -eq 'lineSpacing') {
              $q = $h.HParameterSet.HParaShape; [void]$act.GetDefault('ParagraphShape', $q.HSet)
              $q.LineSpacingType = 0; $q.LineSpacing = [int]$a.value; $ok = [bool]$act.Execute('ParagraphShape', $q.HSet)
            } elseif ($a.op -eq 'font') {
              $q = $h.HParameterSet.HCharShape; [void]$act.GetDefault('CharShape', $q.HSet); $f = "$($a.value)"
              $q.FaceNameHangul = $f; $q.FaceNameLatin = $f; $q.FaceNameHanja = $f; $q.FaceNameJapanese = $f; $q.FaceNameOther = $f; $q.FaceNameSymbol = $f; $q.FaceNameUser = $f
              $q.FontTypeHangul = 1; $q.FontTypeLatin = 1; $q.FontTypeHanja = 1; $q.FontTypeJapanese = 1; $q.FontTypeOther = 1; $q.FontTypeSymbol = 1; $q.FontTypeUser = 1
              $ok = [bool]$act.Execute('CharShape', $q.HSet)
            }
          }
        } catch { $ok = $false }
        try { [void]$h.Run('Cancel') } catch {}
        $done += $ok
      }
      Reply $m.id $true @{ done = $done } $null
    }
    'fields' { Reply $m.id $true @{ list = "$($h.GetFieldList(0, 0))" } $null }
    'putFields' { $h.PutFieldText($m.names, $m.values); Reply $m.id $true @{} $null }
    'fit'    { Fit-Width $h; Reply $m.id $true @{} $null }
    'save'   {
      # 바뀐 게 있을 때만 저장 (매번 저장하면 한글이 잠깐씩 멈춤)
      $mod = $true; try { $mod = [bool]$h.IsModified } catch {}
      if ($mod) { [void]$h.Save($true) }
      Reply $m.id $true @{ saved = $mod } $null
    }
    'glideTo' {
      # 지금 자리에서 n번째 글(예: (인))까지 한 줄씩 천천히 내려가며 화면을 옮김 (순간이동 대신). 못 가면 바로 그 자리로
      $l0 = 0; $p0 = 0; $o0 = 0; $h.GetPos([ref]$l0, [ref]$p0, [ref]$o0)
      $found = $false
      try { [void]$h.MovePos(2, 0, 0); $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
        for ($k = 0; $k -le [int]$m.n; $k++) {
          [void]$act.GetDefault('ForwardFind', $p.HSet); $p.FindString = [string]$m.text; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
          $found = [bool]$act.Execute('ForwardFind', $p.HSet); if (-not $found) { break }
        } } catch { $found = $false }
      if (-not $found) { [void]$h.SetPos($l0, $p0, $o0); Reply $m.id $true @{ ok = $false } $null; return }
      try { [void]$h.Run('Cancel') } catch {}
      $lt = 0; $pt = 0; $ot = 0; $h.GetPos([ref]$lt, [ref]$pt, [ref]$ot)
      if (-not $m.jump) {
        [void]$h.SetPos($l0, $p0, $o0)
        $ms = if ($m.ms) { [int]$m.ms } else { 18 }
        for ($i = 0; $i -lt 1500; $i++) {
          $l1 = 0; $p1 = 0; $o1 = 0; $h.GetPos([ref]$l1, [ref]$p1, [ref]$o1)
          if ($l1 -eq $lt -and $p1 -eq $pt) { break }
          try { [void]$h.Run('MoveLineDown') } catch { break }
          $l2 = 0; $p2 = 0; $o2 = 0; $h.GetPos([ref]$l2, [ref]$p2, [ref]$o2)
          if ($l2 -eq $l1 -and $p2 -eq $p1 -and $o2 -eq $o1) { break }  # 문서 끝
          Start-Sleep -Milliseconds $ms
        }
      }
      if ($m.center) {
        # 목표에 닿은 뒤 몇 줄 더 내려가면, 목표로 커서를 되돌려도 화면은 그대로라 목표가 화면 가운데쯤에 옴
        $ms2 = if ($m.ms) { [int]$m.ms } else { 18 }
        for ($i = 0; $i -lt [int]$m.center; $i++) {
          $l1 = 0; $p1 = 0; $o1 = 0; $h.GetPos([ref]$l1, [ref]$p1, [ref]$o1)
          try { [void]$h.Run('MoveLineDown') } catch { break }
          $l2 = 0; $p2 = 0; $o2 = 0; $h.GetPos([ref]$l2, [ref]$p2, [ref]$o2)
          if ($l2 -eq $l1 -and $p2 -eq $p1 -and $o2 -eq $o1) { break }
          Start-Sleep -Milliseconds $ms2
        }
      }
      [void]$h.SetPos($lt, $pt, $ot)
      Reply $m.id $true @{ ok = $true } $null
    }
    'pageFit' {
      # 쪽 수와 마지막 쪽 줄 수. fix면 마지막 쪽이 몇 줄뿐일 때 줄 간격을 조금씩(최대 3번) 줄여 앞 쪽으로 당김. 쪽이 안 줄면 되돌림
      function Last-Lines($h) {
        [void]$h.MovePos(3, 0, 0)
        $sc = 0; $sn = 0; $pg = 0; $col = 0; $ln = 0; $ps2 = 0; $ov = 0; $cn = ''
        try { [void]$h.KeyIndicator([ref]$sc, [ref]$sn, [ref]$pg, [ref]$col, [ref]$ln, [ref]$ps2, [ref]$ov, [ref]$cn) } catch { $ln = -1 }
        return [int]$ln
      }
      $l0 = 0; $p0 = 0; $o0 = 0; $h.GetPos([ref]$l0, [ref]$p0, [ref]$o0)
      $pages = [int]$h.PageCount; $lines = Last-Lines $h; $fixed = $false; $steps = 0
      if ($m.fix -and $pages -gt 1 -and $lines -ge 0 -and $lines -le [int]("0$($m.max)" -replace '^0$', '4')) {
        for ($i = 0; $i -lt 3; $i++) {
          [void]$h.Run('SelectAll'); $ok = $false; try { $ok = [bool]$h.Run('ParagraphShapeDecreaseLineSpacing') } catch {}; [void]$h.Run('Cancel')
          if (-not $ok) { break }
          $steps++
          if ([int]$h.PageCount -lt $pages) { $fixed = $true; break }
        }
        if (-not $fixed) { for ($i = 0; $i -lt $steps; $i++) { try { [void]$h.Run('Undo') } catch {} } }
        $pages2 = [int]$h.PageCount; $lines = Last-Lines $h; $pages = $pages2
      }
      try { [void]$h.SetPos($l0, $p0, $o0) } catch {}
      Reply $m.id $true @{ pages = $pages; lastLines = $lines; fixed = $fixed; steps = $steps } $null
    }
    'stampAt' {
      # n번째 글(예: (인)) 자리에 도장 그림을 바로 넣음 (문서를 다시 열지 않아 화면이 깜빡이지 않음). 위치·크기는 kordoc이 계산한 값
      $found = $false
      try { [void]$h.MovePos(2, 0, 0); $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
        for ($k = 0; $k -le [int]$m.n; $k++) {
          [void]$act.GetDefault('ForwardFind', $p.HSet); $p.FindString = [string]$m.text; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
          $found = [bool]$act.Execute('ForwardFind', $p.HSet); if (-not $found) { break }
        } } catch { $found = $false }
      if (-not $found) { Reply $m.id $false $null '날인 자리를 찾지 못했어요.'; return }
      try { [void]$h.Run('Cancel') } catch {}
      $dir = Join-Path $env:TEMP 'siddhartha'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
      $img = Join-Path $dir ('seal~' + [DateTime]::Now.Ticks + '.png'); [IO.File]::WriteAllBytes($img, [Convert]::FromBase64String([string]$m.b64))
      $mm = 25.4 / 7200
      $ctrl = $h.InsertPicture($img, $true, 1, $false, $false, 0, [double]$m.w * $mm, [double]$m.h * $mm)
      if (-not $ctrl) { Reply $m.id $false $null '그림을 넣지 못했어요.'; return }
      $vr = @{ PAPER = 0; PAGE = 1; PARA = 2 }[[string]$m.vr]; if ($null -eq $vr) { $vr = 2 }
      $hr = @{ PAPER = 0; PAGE = 1; COLUMN = 2; PARA = 3 }[[string]$m.hr]; if ($null -eq $hr) { $hr = 2 }
      $ps = $ctrl.Properties
      foreach ($kv in @(@('TreatAsChar', 0), @('TextWrap', 2), @('AllowOverlap', 1), @('VertRelTo', $vr), @('VertAlign', 0), @('VertOffset', [int]$m.vo), @('HorzRelTo', $hr), @('HorzAlign', 0), @('HorzOffset', [int]$m.ho))) { try { $ps.SetItem($kv[0], $kv[1]) } catch {} }
      $ctrl.Properties = $ps
      try { [void]$h.Run('Cancel') } catch {}
      try { Remove-Item $img -Force } catch {}
      Reply $m.id $true @{ ok = $true } $null
    }
    'findNth' {
      # n번째 글(예: (인))을 찾아 한글 화면을 그 자리로 옮김 (고른 표시는 풂)
      $found = $false
      try { [void]$h.MovePos(2, 0, 0); $act = $h.HAction; $p = $h.HParameterSet.HFindReplace
        for ($k = 0; $k -le [int]$m.n; $k++) {
          [void]$act.GetDefault('ForwardFind', $p.HSet); $p.FindString = [string]$m.text; $p.IgnoreMessage = 1; $p.Direction = 0; $p.MatchCase = 1; $p.FindRegExp = 0
          $found = [bool]$act.Execute('ForwardFind', $p.HSet); if (-not $found) { break }
        } } catch { $found = $false }
      if ($found) { try { [void]$h.Run('Cancel') } catch {} }
      Reply $m.id $true @{ ok = $found } $null
    }
    default  { Reply $m.id $false $null "모르는 명령: $($m.cmd)" }
  }

}
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  $m = $null
  try {
    $m = $line | ConvertFrom-Json
    try { Run-Cmd $m }
    catch {
      # 한글을 닫았다 다시 열면 예전 연결이 끊김(RPC 서버 사용 불가) → 새로 연결해서 한 번 더
      if ("$($_.Exception.Message)" -match '800706BA|800706BE|80010108|80010012|RPC|연결') { $script:hwp = $null; $script:embedded = [IntPtr]::Zero; Run-Cmd $m } else { throw }
    }
  } catch {
    $msg = $_.Exception.Message
    if ($msg -match '80040154|REGDB_E_CLASSNOTREG|클래스가 등록') { $msg = '한글(한컴오피스)이 설치되어 있지 않거나 자동화 기능이 꺼져 있어요.' }
    Reply ($(if ($m) { $m.id } else { 0 })) $false $null $msg
  }
}
