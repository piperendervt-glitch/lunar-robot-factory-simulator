"""Offline lunar vlog editor. python -B tools/vlog.py render | preview | finish --choice 1"""
import argparse
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

from vlog_story import scan, script
from vlog_mix import mix, video
from vlog_review import review
from vlog_recovery import recover
from film_chunks import checked_prefix

ROOT = Path(__file__).resolve().parents[1]
SPEECH = ROOT/'tools/audiogen/vlog.mjs'


def read(path):
    return json.loads(path.read_text('utf-8-sig'))


def choose(take, base):
    if take:
        path = Path(take)
        if path.name == 'moves.jsonl':
            path = path.parent
        if path.parent==Path('.') and not path.is_absolute():
            path = base/path
        return path.resolve()
    for path in sorted(base.glob('????????-??????/moves.jsonl'),reverse=True):
        with path.open('rb') as src:
            first = src.readline()
        if not first.endswith(b'\n'):
            raise ValueError('Another visit may still be saving. Specify --take or wait for completion.')
        if json.loads(first).get('vlog') is True:
            # Never pick an older recording if the latest one is incomplete.
            return path.parent
    raise ValueError('No Vlog recording. Run .\\start-vr-trial.cmd, then leave with B twice.')


def verified(folder, take):
    frames = folder/'clean.frames'
    config = read(frames/'settings.json')
    result = read(frames/'replay.json')
    expected = dict(record=take['digest'],vlog=True,hud=False,helmet=False,fog=False,
                    position=0,rotation=0,game=True)
    if any(config.get(k)!=v for k,v in expected.items()):
        raise ValueError('This movie was not made from this take with the clean camera.')
    if (result.get('eventMismatch') is not None or not 0<=result['off']<=.0001 or result['torn'] or
            result['frames']!=take['frames'] or not result['sound'].get('effectsOnly')):
        raise ValueError('Unverified headset replay or sound. Stop before generating dialogue.')
    # checked includes warm-up and test shots in THIS run. Those must never
    # stand in for frames saved by an earlier run, even on a short resume.
    count = config['count']
    rendered = result.get('rendered', count)
    if type(rendered) is not int or not 0 <= rendered <= count or result.get('checked',0) < rendered:
        raise ValueError('Incomplete camera verification for the latest render.')
    qualities = [result.get('quality') or {}] if rendered else []
    if rendered < count:
        qualities.append(checked_prefix(frames, config, count-rendered))
    if any(q.get('level')!='photoreal' or not q.get('filmTone') or
           config['grid']>1 and q.get('aa')!='grid' or
           'size' in q and q['size']!=list(map(int,config['size'].split('x'))) for q in qualities):
        raise ValueError('Expected verified photoreal frames. Check the replay settings.')
    v = video(folder/'clean.mp4')
    if (v['codec_name']!='h264' or v['has_b_frames'] or v['time_base']!='1/48000'
            or v['avg_frame_rate']!=str(config['fps'])+'/1'
            or int(v['nb_frames'])!=config['count'] or f"{v['width']}x{v['height']}"!=config['size']
            or abs(float(v['duration'])-config['count']/config['fps'])>.002):
        raise ValueError('Picture count or duration mismatch.')
    if (frames/'game.f32').stat().st_size != config['count']*48000//config['fps']*4:
        raise ValueError('Incomplete effects stem.')
    return config


def validate(doc, take, config):
    seconds = config['count']/config['fps']
    if doc['record']!=take['digest'] or doc['start']!=config['start'] or doc['seconds']!=seconds:
        raise ValueError('Wrong script for this video. Use the correct output directory.')
    if not doc['lines']:
        raise ValueError('No exchange fits this take. Use a longer take or edit script.json.')
    groups=set()
    previous, at = None, -1
    for line in doc['lines']:
        key = line['group']
        if (not isinstance(key,str) or not key or (key!=previous and key in groups)
            or not at<line['at']<line['until']<=seconds+.0005 or line['at']<0):
            raise ValueError('Check the order and scene limits in script.json.')
        groups.add(key)
        previous, at = key, line['at']


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('step',choices=('info','render','review','preview','save','finish','mix'))
    p.add_argument('--take',help='recording folder, default: latest Vlog visit')
    p.add_argument('--output',type=Path,help='working directory for this edit')
    p.add_argument('--choice',type=int,help='ElevenLabs preview number to save')
    p.add_argument('--size',choices=('1920x1080','3840x2160'),default='1920x1080')
    p.add_argument('--fps',choices=(24,30,60),type=int,default=30)
    p.add_argument('--start',type=float,default=0)
    p.add_argument('--end',type=float)
    p.add_argument('--grid',type=int,choices=(1,2,3,4),default=2)
    args=p.parse_args()
    if args.choice is not None and (args.step not in ('save','finish') or args.choice<1):
        p.error('--choice N is for save or finish only.')
    if args.step=='save' and args.choice is None:
        p.error('Use save --choice N.')
    source=choose(args.take,ROOT/'recordings')
    target=(args.output or ROOT/'logs'/'vlog'/source.name).resolve()
    if source==target or source in target.parents or not re.fullmatch('[A-Za-z0-9_.-]+',source.name):
        raise ValueError('Use a separate output directory. Keep the original visit unmodified.')
    source=recover(source, ROOT/'logs'/'vlog-recovered')
    if source==target or source in target.parents:
        raise ValueError('Keep the recovery copy separate from the movie.')
    take=scan(source/'moves.jsonl')
    print('Take',source.name,round(take['seconds'],2),'seconds,',take['frames'],'frames, hands L/R',
          take['left'],take['right'],flush=True)
    if args.step=='info':
        print('Output',target)
        return
    for tool in ('ffmpeg','ffprobe','node'):
        if not shutil.which(tool):
            raise ValueError(f'{tool} was not found on PATH.')
    script_path = target/'script.json'
    def voices(*step):
        subprocess.run(['node',str(SPEECH),str(script_path),*step],cwd=ROOT,check=True)
    if args.step=='render':
        end=take['seconds'] if args.end is None else args.end
        if not 0<=args.start<end<=take['seconds']+.000001:
            raise ValueError('Invalid range for this recording.')
        target.mkdir(exist_ok=True,parents=True)
        if not (target/'clean.frames'/'settings.json').exists() and any(target.iterdir()):
            raise ValueError('Use an empty output directory for the first render.')
        print('Output',target,'Free GB',round(shutil.disk_usage(target).free/1e9,1),flush=True)
        cmd=[sys.executable,'-B',str(ROOT/'tools/film.py'),str(source),str(target/'clean.mp4'),
             '--vlog','--verify','--size',args.size,'--fps',str(args.fps),'--grid',str(args.grid),
             '--chunk','10','--start',str(args.start),'--end',str(end)]
        subprocess.run(cmd,cwd=ROOT,check=True)
    config=verified(target,take)
    if args.step=='render' and not script_path.exists():
        doc=script(take,config['start'],config['count']/config['fps'])
        with script_path.open('x',encoding='utf8') as f:
            json.dump(doc,f,ensure_ascii=False,indent=2)
        print('Clean picture and effects:',target/'clean.mp4')
        print('Dialogue:',script_path)
        if not doc['lines']:
            review(target,[])
            print('Too short for automatic dialogue. No speech requested.')
            return
    doc=read(script_path)
    validate(doc,take,config)
    if args.step in ('render','review'):
        voices('--manifest')
        review(target,doc['lines'])
        print('Open review.html before requesting speech. No API calls made.')
    elif args.step=='preview':
        voices('--preview')
    else:
        if args.choice is not None:
            voices('--save',str(args.choice))
        if args.step=='save':
            return
        if args.step=='finish':
            voices('--generate')
        voices('--check')
        mix(target,config,doc['lines'])
        review(target,read(target/'timing.json'),final=True)


if __name__=='__main__':
    try:
        main()
    except (OSError,ValueError,KeyError,RuntimeError,subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
