"""用眼健康监测本地静态服务器。


双击 启动.bat 时优先调用本脚本；没有 Python 环境时改用 tools/serve.ps1。
只用标准库，端口从 8765 起找空闲的。
"""



import http.server
import os
import socket
import socketserver
import sys
import threading
import webbrowser


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.wasm': 'application/wasm',
        '.task': 'application/octet-stream',
        '.json': 'application/json; charset=utf-8',
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
    }



    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)


    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()



    def log_message(self, fmt, *args):
        pass



def find_port(start=8765, count=20):
    for port in range(start, start + count):
        with socket.socket() as s:
            try:
                s.bind(('0.0.0.0', port))
                return port
            except OSError:
                continue
    return None


def lan_ip():
    # 用 UDP 探测默认出口地址，不真正发包
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('10.255.255.255', 1))
            return s.getsockname()[0]
    except OSError:
        return None


def main():
    port = find_port()
    if not port:
        print('没有可用端口，请关闭占用 8765-8784 的程序后重试')
        input('按回车退出...')
        return 1




    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('0.0.0.0', port), Handler)
    url = 'http://localhost:%d/index.html' % port
    lan = lan_ip()
    phone_url = 'http://%s:%d/index.html' % (lan, port) if lan else None


    print()
    print('  用眼健康监测已启动')
    print('  电脑访问：' + url)
    if phone_url:
        print('  手机访问：' + phone_url + '  (手机与电脑连同一个WiFi)')
    print('  关闭本窗口即停止服务')
    print()
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()


    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0



if __name__ == '__main__':
    sys.exit(main())
