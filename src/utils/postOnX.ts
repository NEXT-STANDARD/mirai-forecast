/** X の投稿画面を開く。投稿するかどうかは本人が決める */
export const postOnX = (text: string, url?: string): void => {
  const query = `text=${encodeURIComponent(text)}${url ? `&url=${encodeURIComponent(url)}` : ''}`;
  window.open(`https://twitter.com/intent/tweet?${query}`, '_blank', 'noopener,noreferrer');
};
