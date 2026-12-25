import { useState } from 'react';
import { Download, Package, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleInstallNow = async () => {
    if (isInstallable) {
      await install();
    }
  };

  return (
    <>
      <div className={compact ? 'inline-flex items-center gap-2' : 'space-y-2'}>
        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={handleInstallNow}
            className={
              compact
                ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0'
                : 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap'
            }
          >
            <Download className="w-3.5 h-3.5" />
            <span>一键安装到桌面</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0'
              : 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isInstalled ? '获取独立安卓安装包' : '手机桌面安装 / 安卓安装包'}</span>
        </button>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="手机安装与安卓打包指引"
        >
          <div
            className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">手机端安装与独立安卓安装包</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="关闭指引"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm text-slate-600 leading-relaxed">
              {/* Method 1: PWA Home Screen */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-blue-700" />
                    <span>方式一：直接安装到手机桌面（免打包 · 离线可用）</span>
                  </p>
                </div>
                {isIOS ? (
                  <p className="text-xs leading-relaxed">
                    1. 在苹果手机自带浏览器中打开本应用链接。<br />
                    2. 点击底部工具栏的「分享」图标，向下滑动并点击「添加到主屏幕」，即可生成桌面图标全屏使用。
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed">
                    1. 在安卓手机浏览器中打开本应用链接。<br />
                    2. 点击上方「一键安装到桌面」，或在浏览器菜单「⋮」中选择「安装应用 / 添加到主屏幕」。<br />
                    3. 安装后将以独立全屏窗口运行，支持断网打开与免登录本地存储。
                  </p>
                )}
                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={handleInstallNow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    立即安装到当前设备桌面
                  </button>
                )}
              </div>

              {/* Method 2: Standalone APK */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-blue-700" />
                  <span>方式二：编译独立安卓安装包（已内置完整安卓工程）</span>
                </p>
                <p className="text-xs leading-relaxed">
                  本项目已完成原生安卓工程配置（包含相机、麦克风、相册权限及应用图标），提供两种出包途径：
                </p>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs text-slate-700">
                  <div>
                    <strong className="text-slate-900">途径 A（云端自动出包，无需安装开发软件）：</strong>
                    将项目同步到代码仓库后，云端自动构建流水线会自动编译并生成可直接下载安装的「展脉名片夹-安卓安装包」。
                  </div>
                  <div>
                    <strong className="text-slate-900">途径 B（本地电脑编译）：</strong>
                    导出项目代码到本地后，在项目目录依次执行更新同步与安卓构建命令，即可生成独立安装包文件并发送至安卓手机安装。
                  </div>
                </div>
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  我知道了
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>当前处于离线状态 — 本地数据与缓存仍可正常使用</span>
    </div>
  );
}
