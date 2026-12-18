#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shlwapi.h>
#include <shellapi.h>
// Offline launcher. No shell, self-update, network service or administrator requirements.
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE prior,PWSTR arg,int mode){
 WCHAR html[4096], edge[4096], url[16384],cmd[24000];
 DWORD len=16384;
 if(!GetModuleFileNameW(NULL,html,4096)||!PathRemoveFileSpecW(html)||!PathAppendW(html,L"LunarRobotFactorySimulator.html")||GetFileAttributesW(html)==INVALID_FILE_ATTRIBUTES){
  MessageBoxW(NULL,L"Extract the full ZIP before launching LunarRobotFactorySimulator.",L"Lunar Robot Factory Simulator",MB_OK|MB_ICONERROR);return 1;
 }
 const WCHAR *locations[]={L"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe",L"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe",L"%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe"};
 if(SUCCEEDED(UrlCreateFromPathW(html,url,&len,0))){
  for(int i=0;i<3;i++){
   if(!ExpandEnvironmentStringsW(locations[i],edge,4096)||GetFileAttributesW(edge)==INVALID_FILE_ATTRIBUTES)continue;
   lstrcpyW(cmd,L"\"");lstrcatW(cmd,edge);lstrcatW(cmd,L"\" --app=\"");lstrcatW(cmd,url);lstrcatW(cmd,L"\" --window-size=1500,940");
   STARTUPINFOW si={.cb=sizeof(si)}; PROCESS_INFORMATION p={0};
   if(CreateProcessW(edge,cmd,NULL,NULL,FALSE,0,NULL,NULL,&si,&p)){
    CloseHandle(p.hThread);CloseHandle(p.hProcess);return 0;
   }
  }
 }
 if((INT_PTR)ShellExecuteW(NULL,L"open",html,NULL,NULL,SW_SHOWNORMAL)>32)return 0;
 MessageBoxW(NULL,L"Open LunarRobotFactorySimulator.html with Edge or Chrome.",L"Lunar Robot Factory Simulator",MB_OK);return 2;
}
