import { useState } from 'react';
import { ArrowRight, Briefcase, Camera, Cloud, FileSpreadsheet, FolderKanban } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { HERO_BANNER_PATH } from '../lib/sampleData';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  onUseLocalMode: () => void;
}

export function LoginScreen({ onUseLocalMode }: LoginScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '登录失败，请稍后重试';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg('谷歌账号登录未完成。国内网络或无谷歌服务的手机可直接点击下方「免登录本地使用」。');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="w-full max-w-7xl mx-auto px-6 lg:px-10 py-5 flex items-center justify-between gap-8 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center">
            <Briefcase className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900">展脉名片夹</span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
          <span className="whitespace-nowrap">展会分组归档</span>
          <span className="whitespace-nowrap">现场交谈速记</span>
          <span className="whitespace-nowrap">客户合影留存</span>
          <span className="whitespace-nowrap">一键导出 Excel</span>
        </div>
        <button
          type="button"
          onClick={onUseLocalMode}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          直接进入使用
        </button>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-10 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-between py-2">
          <div>
            <p className="text-sm font-medium text-blue-700 mb-3">
              展会人脉与商机跟进工作台 · 支持手机离线免登录
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.2] mb-5">
              把每一场展会的名片、交谈与合影，沉淀为可跟进的客户资产
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              无需登录谷歌账号即可在安卓/苹果手机本地离线使用，按展会与意向归类客户名片、语音速记交谈细节、保存客户合影并一键导出标准 Excel 表格；也支持随时登录谷歌账号进行跨设备云端同步。
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-4">
              <button
                type="button"
                onClick={onUseLocalMode}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>免登录本地使用（手机离线可用）</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Cloud className="w-4 h-4 text-slate-500" />
                <span>{signingIn ? '正在验证...' : '谷歌账号云端同步'}</span>
              </button>
            </div>

            <div className="mb-8 flex items-center gap-3">
              <PWAInstallButton compact />
              <span className="text-xs text-slate-500">
                本地数据保存在本机浏览器中，断网展会现场同样流畅可用
              </span>
            </div>

            {errorMsg && (
              <p className="text-sm text-red-600 mb-6" role="alert">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-slate-200">
            <div>
              <FolderKanban className="w-5 h-5 text-slate-700 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1">多维分类管理</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                按展会文件夹、A/B/C 意向分级、客户角色与跟进状态快速检索。
              </p>
            </div>
            <div>
              <Camera className="w-5 h-5 text-slate-700 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1">名片与合影双存</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                同步保存名片正反面扫描与展位客户合影，展后看脸识人零遗漏。
              </p>
            </div>
            <div>
              <FileSpreadsheet className="w-5 h-5 text-slate-700 mb-2.5" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1">一键导出 Excel</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                导出含客户明细、交谈记录与展会汇总统计的标准 Excel 表格。
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[340px] lg:min-h-full">
          <img
            src={HERO_BANNER_PATH}
            alt="现代国际贸易展会大厅实景"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-6 sm:p-8">
            <p className="text-xs font-mono text-slate-300 mb-2">
              支持手机离线安装 · 本地存储或云端同步自由切换
            </p>
            <p className="text-lg sm:text-xl font-semibold text-white leading-snug max-w-md">
              从广交会到海外专业展，展后 30 秒输出完整客户复盘表格
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
