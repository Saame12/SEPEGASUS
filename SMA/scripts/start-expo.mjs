import {networkInterfaces} from 'node:os';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
if(existsSync('.env'))process.loadEnvFile('.env');
const args=process.argv.slice(2);
const emulator=args.includes('--emulator');
const addresses=Object.entries(networkInterfaces()).flatMap(([name,entries])=>entries
  .filter(e=>e.family==='IPv4'&&!e.internal&&!/^169\.254\./.test(e.address))
  .map(e=>({name,address:e.address})));
const physical=addresses.filter(e=>!/virtual|vethernet|vmware|wsl|docker|vpn|loopback/i.test(e.name));
physical.sort((a,b)=>Number(/wi-?fi|wireless|wlan/i.test(b.name))-Number(/wi-?fi|wireless|wlan/i.test(a.name)));
const host=(physical[0]||addresses[0])?.address;
const configured=process.env.EXPO_PUBLIC_SMA_API_URL?.trim();
const api=emulator?'http://10.0.2.2:4320':configured||(host?'http://'+host+':4320':'');
if(!api){console.error('Không tìm thấy IP LAN. Kết nối Wi-Fi hoặc đặt EXPO_PUBLIC_SMA_API_URL trong SMA/.env.');process.exit(1);}
let url;
try{url=new URL(api);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error();}
catch{console.error('EXPO_PUBLIC_SMA_API_URL phải là địa chỉ máy chủ, ví dụ http://192.168.1.10:4320.');process.exit(1);}
if(!emulator&&['localhost','127.0.0.1','0.0.0.0','10.0.2.2'].includes(url.hostname)){
  console.error('Địa chỉ hiện tại chỉ dùng trên máy tính/emulator. Đặt IP LAN trong SMA/.env để dùng điện thoại, hoặc chạy npm run android.');process.exit(1);
}
const cli=fileURLToPath(new URL('../node_modules/expo/bin/cli',import.meta.url));
if(!existsSync(cli)){console.error('Chưa cài Expo. Chạy npm ci trong thư mục SMA.');process.exit(1);}
console.log('SMA — ứng dụng nhân viên. API: '+url.origin);
console.log('Backend: chạy npm start tại thư mục SE. Điện thoại và máy tính cần cùng Wi-Fi.');
try{const r=await fetch(url.origin.replace('10.0.2.2','127.0.0.1')+'/health',{signal:AbortSignal.timeout(3000)});if(!r.ok)throw Error();}
catch{console.warn('Chưa kết nối được bridge cổng 4320. Khởi động backend trước khi đăng nhập.');}
const child=spawn(process.execPath,[cli,'start','--go','--lan',...(emulator?['--android']:[]),...args.filter(a=>a!=='--emulator')],
  {cwd:root,env:{...process.env,EXPO_PUBLIC_SMA_API_URL:url.origin,
    ...(host&&!process.env.REACT_NATIVE_PACKAGER_HOSTNAME?{REACT_NATIVE_PACKAGER_HOSTNAME:host}:{})},stdio:'inherit',windowsHide:true});
child.on('error',e=>{console.error(e.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code||0;});
process.on('SIGINT',()=>child.kill());
process.on('SIGTERM',()=>child.kill());
