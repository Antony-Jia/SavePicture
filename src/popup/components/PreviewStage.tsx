import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import type { CardStyleConfig, ExtractedPageData } from '../../types';
import GitHubClassicCard from './templates/GitHubClassicCard';
import MinimalCard from './templates/MinimalCard';
import SocialShowcaseCard from './templates/SocialShowcaseCard';

interface PreviewStageProps {
  data: ExtractedPageData;
  config: CardStyleConfig;
  summaryHighlights?: string[];
  summaryTags?: string[];
  chineseUi?: boolean;
}

const ASPECT_VALUES: Record<Exclude<CardStyleConfig['aspectRatio'], 'auto'>, number> = {
  '1.91:1': 1.91,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
};

const EXPORT_WIDTH = 640;

const PreviewStage = forwardRef<HTMLDivElement, PreviewStageProps>(function PreviewStage(
  { data, config, summaryHighlights, summaryTags, chineseUi = false },
  forwardedRef,
) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: EXPORT_WIDTH, height: 320 });

  useLayoutEffect(() => {
    const node = localRef.current;
    if (!node) return;
    const update = () => {
      setSize({
        width: node.offsetWidth || EXPORT_WIDTH,
        height: node.offsetHeight || 320,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [data, config]);

  const scale = Math.min(440 / size.width, 1);
  const aspect = config.aspectRatio === 'auto' ? undefined : ASPECT_VALUES[config.aspectRatio];
  const background = config.backgroundType === 'transparent' ? 'transparent' : config.backgroundValue;

  const setRefs = (node: HTMLDivElement | null) => {
    localRef.current = node;
    if (typeof forwardedRef === 'function') forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };

  const templateProps = { data, config, summaryHighlights, summaryTags, chineseUi };

  return (
    <div className="checkerboard h-full w-full overflow-auto p-4">
      <div className="flex min-h-full w-full items-center justify-center">
        <div
          className="relative shrink-0"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <div
            className="absolute left-0 top-0"
            style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
          >
            <div
              ref={setRefs}
              data-export-root
              className="flex"
              style={{
                width: EXPORT_WIDTH,
                height: aspect ? EXPORT_WIDTH / aspect : undefined,
                minHeight: aspect ? undefined : 280,
                padding: config.padding,
                background,
              }}
            >
              {config.template === 'github-classic' && <GitHubClassicCard {...templateProps} />}
              {config.template === 'social-showcase' && <SocialShowcaseCard {...templateProps} />}
              {config.template === 'minimal' && <MinimalCard {...templateProps} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default PreviewStage;
