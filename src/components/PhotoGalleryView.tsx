import { useState } from 'react';
import { Camera } from 'lucide-react';
import { INTENT_SHORT_LABELS, type BusinessCard, type Exhibition } from '../types';
import { PhotoFrame } from './PhotoFrame';

interface PhotoGalleryViewProps {
  cards: BusinessCard[];
  exhibitions: Exhibition[];
  onSelectCard: (card: BusinessCard) => void;
  onPreviewPhoto: (url: string, caption: string) => void;
}

export function PhotoGalleryView({
  cards,
  exhibitions,
  onSelectCard,
  onPreviewPhoto,
}: PhotoGalleryViewProps) {
  const [tab, setTab] = useState<'group' | 'card'>('group');
  const expoMap = new Map(exhibitions.map((e) => [e.id, e]));

  const groupItems = cards.flatMap((card) =>
    card.groupPhotoRefs.map((ref, idx) => ({
      key: `${card.id}_group_${idx}`,
      ref,
      label: `合影 #${idx + 1}`,
      card,
      expoName: expoMap.get(card.exhibitionId)?.name || '未分组展会',
    }))
  );

  const cardItems = cards.flatMap((card) => {
    const list: {
      key: string;
      ref: string;
      label: string;
      card: BusinessCard;
      expoName: string;
    }[] = [];
    const expoName = expoMap.get(card.exhibitionId)?.name || '未分组展会';
    if (card.cardFrontPhotoRef) {
      list.push({
        key: `${card.id}_front`,
        ref: card.cardFrontPhotoRef,
        label: '名片正面',
        card,
        expoName,
      });
    }
    if (card.cardBackPhotoRef) {
      list.push({
        key: `${card.id}_back`,
        ref: card.cardBackPhotoRef,
        label: '名片反面',
        card,
        expoName,
      });
    }
    return list;
  });

  const activeItems = tab === 'group' ? groupItems : cardItems;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">客户合影与名片相册</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            看图识人，快速回溯展会现场相遇场景并一键打开对应客户的交谈记录
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('group')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'group'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            客户合影（<span className="font-mono tabular-nums">{groupItems.length}</span>）
          </button>
          <button
            type="button"
            onClick={() => setTab('card')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'card'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            名片扫描（<span className="font-mono tabular-nums">{cardItems.length}</span>）
          </button>
        </div>
      </div>

      {activeItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Camera className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {tab === 'group' ? '暂未上传客户合影照片' : '暂未上传名片扫描照片'}
          </p>
          <p className="text-xs text-slate-500">
            在录入名片或客户详情侧边栏中拍摄/上传照片后，会自动汇总展示于此。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeItems.map((item) => (
            <article
              key={item.key}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="p-3 pb-0">
                <PhotoFrame
                  photoRef={item.ref}
                  alt={`${item.card.name} ${item.label}`}
                  className="w-full h-48"
                  showZoomHint
                  onClick={(url) =>
                    onPreviewPhoto(
                      url,
                      `${item.card.name} · ${item.card.company}（${item.label}）`
                    )
                  }
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                    <span
                      className={
                        item.card.intentLevel === 'A'
                          ? 'font-semibold text-green-700'
                          : item.card.intentLevel === 'B'
                            ? 'font-semibold text-amber-700'
                            : 'text-slate-600'
                      }
                    >
                      {INTENT_SHORT_LABELS[item.card.intentLevel]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.expoName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCard(item.card)}
                    className="text-left group"
                  >
                    <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {item.card.name}
                      {item.card.title && (
                        <span className="font-normal text-slate-500 ml-1.5 text-xs">
                          {item.card.title}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 truncate">{item.card.company}</p>
                  </button>
                </div>
                {item.card.conversationSummary && (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed border-t border-slate-100 pt-2.5">
                    {item.card.conversationSummary}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
