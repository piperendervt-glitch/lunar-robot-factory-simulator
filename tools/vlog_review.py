"""Self-contained local cue list. Text stays beside the video, never in the export."""
from html import escape
from pathlib import Path


def review(folder, lines, final=False):
    cells = []
    for line in lines:
        p = line['role'] == 'player'
        at = line['actual'] if final else line['at']
        t = round(at*10)
        end = line['end'] if final else min(line['until'],at+max(1., .35+len(line['text'])/(5 if p else 5.7)))
        cells.append(f'<button class="{"p" if p else "n"}" data-t="{at}" data-end="{end}">'
                     f'<span>{t//600:02}:{t//10%60:02}.{t%10}　{"私" if p else "ナビ"}</span>'
                     f'{escape(line["text"])}</button>')
    name = 'vlog' if final else 'clean'
    stage = '完成版 ・ 会話と環境音' if final else '試写 ・ 環境音のみ ／ 会話は仮のタイミング'
    title = '月面のふたり'
    page = Path(__file__).with_name('vlog_review.html').read_text('utf8')
    target = folder/('final.html' if final else 'review.html')
    target.write_text(page.replace('{film}',name).replace('{stage}',stage).replace('{title}',title)
                      .replace('{lines}',''.join(cells) or 'この区間の会話はありません。'), 'utf8')
    print('Review:',target)
