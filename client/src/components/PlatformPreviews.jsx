import { Image as ImageIcon } from 'lucide-react';
import { InstagramIcon, LinkedInIcon, XBrandIcon } from './SocialIcons';

export default function PlatformPreviews({
  hook,
  instagramCaption,
  linkedinText,
  xText,
  hashtags = [],
  imageUrl,
  selectedPlatforms = ['Instagram', 'LinkedIn', 'X'],
  authorName = 'Your Brand',
}) {
  const hashtagString = Array.isArray(hashtags)
    ? hashtags.join(' ')
    : String(hashtags || '');

  const showIg = selectedPlatforms.includes('Instagram');
  const showLi = selectedPlatforms.includes('LinkedIn');
  const showX = selectedPlatforms.includes('X');

  return (
    <div className="space-y-4">
      {showIg && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white flex items-center justify-center">
              <InstagramIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Instagram Preview</p>
              <p className="text-[11px] text-slate-500">@{authorName.toLowerCase().replace(/\s+/g, '')}</p>
            </div>
          </div>

          {imageUrl ? (
            <img src={imageUrl} alt="Post visual" className="w-full h-56 object-cover bg-slate-100" />
          ) : (
            <div className="w-full h-40 bg-slate-100 flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5">
              <ImageIcon className="w-6 h-6" />
              <span>Upload an image for Instagram preview</span>
            </div>
          )}

          <div className="p-4 text-sm text-slate-800 space-y-2">
            {hook && <p className="font-semibold text-slate-900">{hook}</p>}
            <p className="whitespace-pre-line leading-relaxed text-slate-700">
              {instagramCaption || 'Your Instagram caption preview will appear here.'}
            </p>
            {hashtagString && (
              <p className="text-xs text-indigo-600 font-medium break-words">{hashtagString}</p>
            )}
          </div>
        </div>
      )}

      {showLi && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center">
              <LinkedInIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">LinkedIn Preview</p>
              <p className="text-[11px] text-slate-500">{authorName} • 1st</p>
            </div>
          </div>

          <div className="p-4 text-sm text-slate-800 space-y-2">
            {hook && <p className="font-semibold text-slate-900">{hook}</p>}
            <p className="whitespace-pre-line leading-relaxed text-slate-700">
              {linkedinText || 'Your LinkedIn post preview will appear here.'}
            </p>
            {hashtagString && (
              <p className="text-xs text-sky-700 font-medium break-words">{hashtagString}</p>
            )}
          </div>

          {imageUrl && (
            <img src={imageUrl} alt="LinkedIn visual" className="w-full h-44 object-cover border-t border-slate-100" />
          )}
        </div>
      )}

      {showX && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center">
                <XBrandIcon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">X (Twitter) Preview</p>
                <p className="text-[11px] text-slate-500">@{authorName.toLowerCase().replace(/\s+/g, '')}</p>
              </div>
            </div>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                (xText || '').length > 280
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {(xText || '').length}/280
            </span>
          </div>

          <div className="p-4 text-sm text-slate-800 space-y-2">
            <p className="whitespace-pre-line leading-relaxed text-slate-700">
              {xText || 'Your concise X post preview will appear here.'}
            </p>
            {imageUrl && (
              <img src={imageUrl} alt="X visual" className="w-full h-40 object-cover rounded-xl border border-slate-200" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
