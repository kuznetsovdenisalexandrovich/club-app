/* HLS playback, native on Safari and bundled hls.js on MSE browsers. */
(function(root){
  'use strict';
  // Never move or rebuild media when expanding: WebViews can restart an iframe.
  function addClubVideoFullscreen(target,getVideo){
    const b=document.createElement('button');b.type='button';b.className='native-film-fullscreen';
    b.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg>';
    let expanded=false,ancestors=[],disposed=false,generation=0;
    const sync=()=>{const on=expanded||document.fullscreenElement===target;b.setAttribute('aria-label',on?'Выйти из полного экрана':'На весь экран');b.title=on?'Выйти из полного экрана':'На весь экран';b.setAttribute('aria-pressed',String(on));};
    const exitNative=()=>{if(document.fullscreenElement&&(document.fullscreenElement===target||target.contains?.(document.fullscreenElement))&&document.exitFullscreen)Promise.resolve(document.exitFullscreen()).catch(()=>{});};
    const close=()=>{generation++;if(expanded){expanded=false;target.classList.remove('club-video-expanded');ancestors.forEach(e=>e.classList.remove('club-video-fullscreen-parent'));ancestors=[];}exitNative();sync();};
    const fallback=()=>{if(disposed)return;expanded=true;target.classList.add('club-video-expanded');for(let e=target.parentElement;e&&e!==document.documentElement;e=e.parentElement){e.classList.add('club-video-fullscreen-parent');ancestors.push(e);}sync();};
    b.onclick=async e=>{e.stopPropagation();if(expanded||document.fullscreenElement===target){close();return;}const attempt=++generation;
      try{if(target.requestFullscreen){await target.requestFullscreen();if(disposed||attempt!==generation)exitNative();return;}const v=getVideo&&getVideo();if(v&&v.webkitEnterFullscreen){v.webkitEnterFullscreen();return;}}catch(error){}if(attempt===generation)fallback();};
    const key=e=>{if(e.key==='Escape'&&expanded){e.preventDefault();e.stopImmediatePropagation();close();b.focus();}};
    document.addEventListener('fullscreenchange',sync);document.addEventListener('keydown',key,true);sync();target.append(b);
    const remove=()=>{disposed=true;close();document.removeEventListener('fullscreenchange',sync);document.removeEventListener('keydown',key,true);b.remove();};
    remove.close=close;return remove;
  }
  root.addClubVideoFullscreen=addClubVideoFullscreen;
  root.mountClubVideoFullscreen=(target,getVideo)=>{if(!target)return;target.classList.add('club-video-surface');if(!target.clubRemoveFullscreen)target.clubRemoveFullscreen=addClubVideoFullscreen(target,getVideo);};
  root.closeClubVideoFullscreen=target=>{if(target?.clubRemoveFullscreen?.close)target.clubRemoveFullscreen.close();};
  root.removeClubVideoFullscreen=target=>{if(target?.clubRemoveFullscreen){target.clubRemoveFullscreen();target.clubRemoveFullscreen=null;}target?.classList.remove('club-video-surface');};
  class ClubFilmPlayer {
    constructor(slot,options){
      this.options=options; this.slot=slot;
      this.sourcesExpireAt=Date.now()+Math.max(60,Number(options.expiresIn)||14400)*1000-60000;this.refreshing=false;this.lastRefresh=0;
      this.sources=options.sources.filter(s=>/^https:\/\//.test(s.url));
      if(!this.sources.length)throw Error('No film sources');
      this.lifecycleReports=0;this.lateReports=0;this.diagStarted=false;this.diagWaiting=false;this.diagFrame=false;this.engine='unknown';
      this.index=-1;this.position=options.position||0;this.generation=0;
      this.wantsPlay=false;this.started=false;this.destroyed=false;this.exhausted=false;
      this.lastProgress=0;this.probed=false;this.milestones=0;this.quality='auto';this.failedSources=new Set();this.timer=null;this.helpTimer=null;
      this.wrapper=document.createElement('div');this.wrapper.className='native-film';
      this.notice=document.createElement('div');this.notice.className='native-film-notice';
      this.notice.setAttribute('role','status');this.notice.setAttribute('aria-live','polite');
      this.start=this.button(options.text('film.start'),'native-film-start',()=>this.play());
      this.help=document.createElement('div');this.help.className='native-film-help';
      this.retry=this.button(options.text('film.help'),'native-film-retry',()=>{this.panel.hidden=!this.panel.hidden;});
      this.retry.hidden=true;
      this.panel=document.createElement('div');this.panel.className='native-film-help-panel';this.panel.hidden=true;
      if(options.simpleRecovery){
        // Keep source, rendition and engine selection automatic for the public film.
        this.retry.onclick=()=>{
          if(this.destroyed)return;
          if(!this.exhausted){
            if(this.wantsPlay&&options.onAlternative)options.onAlternative();
            return;
          }
          this.retry.hidden=true;
          if(this.botFallback)this.botFallback.hidden=true;
          this.play();
        };
        this.help.append(this.retry);
      }else{
        this.other=this.button(options.text('film.other_server'),'native-film-option',()=>{this.panel.hidden=true;this.wantsPlay=true;this.switchSource(true);});
        this.low=this.button(options.text('film.low'),'native-film-option',()=>this.setQuality('360'));
        this.auto=this.button(options.text('film.auto'),'native-film-option',()=>this.setQuality('auto'));
        this.panel.append(this.other,this.low,this.auto);this.help.append(this.retry,this.panel);
        if(options.onAlternative){
          this.alternative=this.button('Попробовать другой плеер','native-film-retry',()=>options.onAlternative());
          this.alternative.hidden=true;this.help.append(this.alternative);
        }
      }
      if(options.onBotFallback){
        this.botFallback=this.button(options.text('film.bot_watch'),'native-film-option native-film-bot',async()=>{
          if(this.botFallback.disabled)return;
          this.cancelReconnect?.();
          const generation=this.generation;
          const current=()=>!this.destroyed&&(!options.simpleRecovery||generation===this.generation);
          let label=options.text('film.bot_watch');
          this.botFallback.disabled=true;this.botFallback.textContent='Готовим видео в боте…';
          try{const result=await options.onBotFallback();if(current()){this.statusText(result.message||'');if(result.url&&result.status!=='start_bot')label=options.text('mp.bot_chat');}}
          catch(e){if(current())this.statusText(options.simpleRecovery?'Не удалось открыть бота. Попробуй ещё раз.':e.message||options.text('film.bot_failed'));}
          finally{if(!this.destroyed){this.botFallback.textContent=current()?label:options.text('film.bot_watch');this.botFallback.disabled=false;}}
        });
        if(options.simpleRecovery)this.botFallback.className+=' lec-link-btn access-btn';
        this.botFallback.hidden=true;this.wrapper.append(this.botFallback);
      }
      this.wrapper.append(this.notice,this.start);slot.replaceChildren(this.wrapper,this.help);
      this.visibilityHandler=()=>{
        this.lifecycle(document.hidden?'visibility_hidden':'visibility_visible');
        this.clearTimers();this.sourceWaitStarted=null;
        const v=this.video;
        if(document.hidden){
          this.bufferedBeforeHide=this.options.recoverOnReconnect&&this.engine==='native'&&
            this.sources[this.index]?.type==='hls'&&this.diagFrame&&!v.seeking&&v.readyState>=3&&this.hasBuffer();
          return;
        }
        // iOS may discard the entire HLS buffer in the background. A paused
        // viewer still owns the play decision. Only adjust the next stall.
        if(this.bufferedBeforeHide&&!this.exhausted&&!this.resumePending&&!v.seeking&&v.readyState<3&&!this.hasBuffer()){
          this.resumeStarved=true;this.probed=false;
        }
        this.bufferedBeforeHide=false;
        if(this.wantsPlay)this.arm();
      };
      document.addEventListener('visibilitychange',this.visibilityHandler);
      this.switchSource(false);
      this.removeFullscreen=addClubVideoFullscreen(this.wrapper,()=>this.video);
    }
    button(text,className,click){const b=document.createElement('button');b.type='button';b.className=className;b.textContent=text;b.onclick=click;return b;}
    emit(method){if(!this.destroyed)this.options.onEvent({method,time:this.position,duration:this.video?this.video.duration:0});}
    diagnostic(event,extra={}){
      const v=this.video;
      try{if(this.options.onDiagnostic)this.options.onDiagnostic({event,source:this.index,engine:this.engine,
        server:root.clubMediaServer?root.clubMediaServer(this.sources[this.index]?.url):'unknown',position:Math.min(86400,Math.max(0,Math.round(this.position||0))),visible:!document.hidden,
        ready:v&&v.readyState||0,network:v&&v.networkState||0,quality:this.quality,...(root.clubVideoEvidence?root.clubVideoEvidence(v,this.sources[this.index],this.lastProgress):{}),...extra});}catch(e){}
    }
    lifecycle(reason){if(this.lifecycleReports++<12)this.diagnostic('milestone',{reason});}
    lateWatchdog(due){if(Date.now()>due+2000&&this.lateReports++<4)this.diagnostic('milestone',{reason:'watchdog_late'});}
    failure(reason,extra={}){
      this.diagWaiting=true;this.diagnostic('error',{reason,...extra});
      if(this.options.meetingDecoderStatus&&this.engine==='native'&&this.wantsPlay&&
         this.sources[this.index]?.type==='hls'&&(reason==='progress_timeout'||extra.media===4)){
        const state=this.options.meetingDecoderStatus();
        if(state!==this.lastDecoderState){
          this.lastDecoderState=state;
          this.diagnostic('milestone',{reason:state});
        }
      }
      // Default for native video with a low rendition; explicit false opts out.
      // Keep startup, audio and HLS.js recovery on their existing paths.
      // Count renewed playback stalls, not consecutive failed replacements:
      // the existing exhaustive fallback owns that sequence and its deadlines.
      if(this.options.adaptiveRecovery!==false&&this.started&&this.quality==='auto'&&this.engine==='native'&&
         ['hls','mp4'].includes(this.sources[this.index]?.type)&&this.failedSources.size===0&&reason==='progress_timeout'){
        const now=Date.now();this.recentStalls=(this.recentStalls||[]).filter(at=>now-at<300000);this.recentStalls.push(now);
        if(this.recentStalls.length>=2&&this.sources.some(s=>s.lowUrl)){
          this.quality='360';this.failedSources.clear();
          this.sources.forEach((s,i)=>{if(!s.lowUrl)this.failedSources.add(i);});
          this.diagnostic('milestone',{reason:'repeated_stall_low'});
        }
      }
    }
    hasBuffer(){
      const v=this.video;
      try{for(let i=0;i<v.buffered.length;i++){
        if(v.buffered.start(i)<=v.currentTime&&v.buffered.end(i)>v.currentTime+.1)return true;
      }}catch(ignore){}
      return false;
    }
    canWaitForConnection(){
      return !!(this.resumeStarved&&this.wantsPlay&&this.lostRoutes?.size>=2&&this.lostRoutes.size===this.sources.length);
    }
    // A positive response to the existing presence request also works on
    // WebViews where navigator.onLine never changed. No polling or new fetch.
    waitForConnection(onTimeout){
      if(!this.canWaitForConnection())return false;
      this.lostRoutes=null;
      const resume=()=>{
        if(this.destroyed||!this.exhausted||document.hidden)return;
        this.cancelReconnect();
        this.wantsPlay=true;this.panel.hidden=true;this.retry.hidden=true;
        if(this.botFallback)this.botFallback.hidden=true;
        if(this.alternative)this.alternative.hidden=true;
        this.switchSource(true,false,true);
      };
      const deadline=setTimeout(()=>{
        this.cancelReconnect();
        if(!this.destroyed&&this.exhausted&&!document.hidden)onTimeout();
      },180000);
      this.cancelReconnect=()=>{
        clearTimeout(deadline);
        document.removeEventListener('club:presence-confirmed',resume);
        root.removeEventListener('online',resume);
        this.cancelReconnect=null;
      };
      document.addEventListener('club:presence-confirmed',resume);
      root.addEventListener('online',resume);
      return true;
    }
    fault(code){
      if((code==='film_unavailable'||code==='film_stall')&&!this.probed&&root.clubProbeVideo){
        this.probed=true;const position=this.position;
        // Compare independent routes once, in parallel, instead of sampling only the last failure.
        const seen=new Set();
        const lost=this.resumeStarved?(this.lostRoutes=new Set()):null;
        this.sources.slice(0,3).forEach((source,index)=>{
          if(!source.lowUrl||seen.has(source.lowUrl))return;seen.add(source.lowUrl);
          Promise.resolve().then(()=>root.clubProbeVideo(source,position,event=>{
            if(lost&&event.probe_phase==='playlist'&&event.http===0&&['network','timeout'].includes(event.probe_result))lost.add(index);
            this.diagnostic('probe',{...event,source:index,server:root.clubMediaServer?root.clubMediaServer(source.url):'unknown',position:Math.min(86400,Math.max(0,Math.round(position||0)))});},true)).catch(()=>{});
        });
      }
      this.diagWaiting=true;this.diagnostic(code==='film_unavailable'?'unavailable':'stall');try{if(this.options.onFault)this.options.onFault(code);}catch(e){}}
    statusText(text){this.notice.textContent=text;}
    status(key){this.notice.textContent=key?this.options.text(key):'';}
    clearTimers(){clearTimeout(this.timer);clearTimeout(this.helpTimer);this.timer=null;this.helpTimer=null;}
    progress(){
      this.clearTimers();this.stallReported=false;this.retry.hidden=true;this.panel.hidden=true;if(this.alternative)this.alternative.hidden=true;if(this.botFallback)this.botFallback.hidden=true;
      if(this.wantsPlay)this.arm();
    }
    appleFirstFrame(){
      return this.appleColdStart&&this.engine==='native'&&!this.diagFrame&&!this.seekLoading&&!this.resumePending&&
        !this.video.seeking&&!this.video.paused&&this.position>=0&&this.position<1;
    }
    sampleProgress(){
      const v=this.video;
      if(!v||this.resumePending||v.seeking||v.readyState<2)return false;
      const advancing=v.currentTime>this.position+.02;this.position=v.currentTime;
      if(!advancing||v.paused)return false;
      this.resumeRoute=null;this.resumeStarved=false;this.lostRoutes=null;
      this.hasAdvanced=true;this.nativeBurstAt=null;this.lastProgress=Date.now();this.sourceWaitStarted=null;this.seekLoading=false;this.lastUserSeekTarget=null;this.failedSources.clear();
      if(!this.diagFrame||this.diagWaiting){this.diagnostic(this.diagWaiting?'recovered':'frame');this.diagWaiting=false;this.diagFrame=true;}
      this.progress();this.emit('time');return true;
    }
    arm(){
      if(!this.wantsPlay||this.destroyed||this.exhausted||document.hidden)return;
      // Preserve these deadlines through source changes: continuous waiting counts.
      if(!this.helpTimer&&this.retry.hidden&&!this.stallReported){
        const helpDue=Date.now()+(this.options.helpMs||10000);
        const helpTimer=setTimeout(()=>{
          if(this.helpTimer!==helpTimer)return;
          this.helpTimer=null;
          if(!this.wantsPlay||this.destroyed||this.exhausted||document.hidden||this.sampleProgress())return;
          this.lateWatchdog(helpDue);
          if(this.options.simpleRecovery){
            this.stallReported=true;
            if(this.options.onAlternative){
              this.retry.className='native-film-retry';
              this.retry.textContent=this.options.text('film.try_again');
              this.retry.hidden=false;
            }
          }
          else{this.retry.hidden=false;if(this.alternative)this.alternative.hidden=false;}
          this.fault('film_stall');
        },this.options.helpMs||10000);
        this.helpTimer=helpTimer;
      }
      // Loading a replacement at the saved position needs the same bounded
      // window as startup. HAVE_METADATA/NETWORK_LOADING is not a media error.
      const lostMetadata=()=>this.resumeStarved&&this.video.readyState===0;
      const loadingNative=!lostMetadata()&&(this.engine==='native'||this.nativeStarvationRecovery&&this.engine==='hls')&&this.video&&this.video.readyState<3&&this.video.networkState===2;
      const lastCandidate=this.failedSources.size>=this.sources.length-1;
      const restoring=this.resumePending||!!this.video?.seeking;
      const wait=this.options.stallMs||(this.seekLoading||restoring?8000:this.quality==='auto'&&this.index===0&&this.sources.length>1?4000:loadingNative&&lastCandidate?20000:8000);
      if(!this.timer){
        // Metadata/seek callbacks may re-arm timers, but cannot restart the
        // continuous foreground wait budget for this source.
        if(this.sourceWaitStarted==null)this.sourceWaitStarted=Date.now();
        const armedAt=this.sourceWaitStarted;
        const delay=Math.max(0,Math.min(wait,this.options.stallMs||20000)-(Date.now()-armedAt));
        let due=Date.now()+delay,timer;
        const check=()=>{
          if(this.timer!==timer)return;
          this.timer=null;
          // Native media can advance while WebView JavaScript callbacks are delayed.
          if(!this.wantsPlay||this.destroyed||this.exhausted||document.hidden||this.sampleProgress())return;
          // WebKit updates networkState asynchronously after load()/play(). Recheck
          // at the short deadline; extend only a loading final source, never forever.
          // A cold native HLS start can have valid metadata while its first
          // segment is still arriving. Do not discard that work at four seconds.
          // Only the first start gets this bounded grace, never seeks/resumes.
          // On Apple devices the clock may start a few milliseconds above zero. A late
          // playing event can also precede actual advancement by over 1.5s.
          // Only the first playing on this load earns time, never a new cycle.
          const appleStart=this.appleFirstFrame();
          const firstFrameRemaining=8000-(Date.now()-armedAt);
          if(appleStart&&this.firstPlayingAt!=null&&this.video.readyState>=2){
            const until=Math.min(armedAt+(this.index===0?8000:10500),this.firstPlayingAt+2500);
            if(until>Date.now()){
              this.lifecycle('startup_loading_grace');
              due=until;timer=setTimeout(check,until-Date.now());this.timer=timer;return;
            }
          }
          if(!this.options.stallMs&&!this.started&&!this.resumePending&&(this.position===0||appleStart)&&
             this.quality==='auto'&&this.index===0&&this.sources.length>1&&this.engine==='native'&&
             this.sources[this.index]?.type==='hls'&&!this.video.seeking&&this.video.readyState>=1&&this.video.readyState<3&&this.video.networkState===2&&firstFrameRemaining>0){
            this.lifecycle('startup_loading_grace');
            due=Date.now()+firstFrameRemaining;timer=setTimeout(check,firstFrameRemaining);this.timer=timer;return;
          }
          const remaining=20000-(Date.now()-armedAt);
          // A loaded segment is not proof of a decoded frame. Let a seek into
          // buffered data finish before destroying its decoder for another host.
          // Native and MSE share one continuous 20s cap; no extra retry cycle.
          let bufferedSeek=false;
          try{const v=this.video;if(v.seeking)for(let i=0;i<v.buffered.length;i++){
            if(v.buffered.start(i)<=v.currentTime&&v.buffered.end(i)-v.currentTime>=3){bufferedSeek=true;break;}
          }}catch(ignore){}
          if(!this.options.stallMs&&remaining>0&&bufferedSeek){
            due=Date.now()+remaining;timer=setTimeout(check,remaining);this.timer=timer;return;
          }
          if(!this.options.stallMs&&wait<20000&&remaining>0&&!lostMetadata()&&(this.engine==='native'||this.nativeStarvationRecovery&&this.engine==='hls')&&
             this.failedSources.size>=this.sources.length-1&&this.video.readyState<3&&this.video.networkState===2){
            due=Date.now()+remaining;timer=setTimeout(check,remaining);this.timer=timer;return;
          }
          this.lateWatchdog(due);
          this.failure('progress_timeout');
          // A real 360p stream stalled on segment timeouts. If its mirror
          // delivered no metadata, try that previously playing route ONCE.
          // An old diagnostic sample from another position cannot qualify.
          if(this.engine==='hls'&&this.quality==='360'&&this.sources.length===2&&!this.seekLoading){
            const retry=this.resumeRoute;
            this.resumeRoute=null;
            if(retry&&this.resumePending&&this.video.readyState===0&&
               this.failedSources.has(retry.index)&&this.sources[retry.index]===retry.source&&
               Date.now()-retry.at<=12000&&Math.abs(retry.position-this.position)<1){
              this.failedSources.delete(retry.index);
              this.switchSource(false);return;
            }
            if(this.diagFrame&&!this.failedSources.size&&this.position>=1&&
               this.fragmentTimeoutAt!=null&&Date.now()-this.fragmentTimeoutAt<=12000){
              this.resumeRoute={index:this.index,source:this.sources[this.index],at:Date.now(),position:this.position};
            }
          }
          // Windows and Android WebViews may claim native HLS but never deliver metadata.
          // Reuse the already scheduled mirror attempt and the warmed decoder.
          const v=this.video;
          // A saved position may already have initiated a native seek,
          // without a single decoded frame. A manual seek keeps its own policy.
          const savedResume=this.position>=1&&/Android/i.test(root.navigator?.userAgent||'')&&
            (this.resumePending||v.seeking)&&v.readyState<2&&!this.hasBuffer();
          const coldStart=!this.resumePending&&!this.position&&!v.seeking&&v.readyState===0;
          // Desktop may emit playing at HAVE_METADATA before the saved seek
          // completes. Only advancing media confirms that the resume succeeded.
          const meetingResume=this.options.meetingDecoderStatus&&this.options.desktopDecoderRecovery&&
            this.options.position>=1&&this.position>=1&&!this.diagFrame&&
            (this.resumePending||v.seeking)&&v.readyState<2&&!this.hasBuffer();
          if((meetingResume||!this.started&&(this.options.nativeStartupRecovery&&coldStart||savedResume))&&
             this.engine==='native'&&!this.forceHls&&
             this.index===0&&this.sources.length>1&&this.sources[0].type==='hls'&&this.sources[1].type==='hls'&&
             this.quality==='auto'&&!this.seekLoading&&!v.paused&&v.networkState===2&&root.Hls?.isSupported()){
            this.forceHls=true;
            this.diagnostic('milestone',{reason:'native_to_hls'});
          }
          // After two native routes starve mid-film, prefer the existing
          // low pass to another cold master. Keep all three low routes.
          if(this.options.simpleRecovery&&this.options.adaptiveRecovery!==false&&
             this.started&&this.wantsPlay&&this.position>=1&&!this.seekLoading&&
             this.engine==='native'&&this.quality==='auto'&&this.sources.length===3&&
             this.failedSources.size===1&&!this.failedSources.has(this.index)&&
             this.sources.every(s=>s.type==='hls'&&s.lowUrl)&&!this.hasBuffer()&&
             /iPhone|iPad|iPod/i.test(root.navigator?.userAgent||'')){
            this.diagnostic('milestone',{reason:'repeated_stall_low'});
            this.switchSource(false,false,false,true);return;
          }
          if(!this.recoverBufferedNativeStall())this.switchSource(false);
        };
        timer=setTimeout(check,delay);
        this.timer=timer;
      }
    }
    recoverBufferedNativeStall(){
      const v=this.video;
      // Only a previously advancing Android native decoder with data ahead.
      // Leave startup/preload, user seeks, iOS and network starvation unchanged.
      if(this.forceHls||this.engine!=='native'||!this.diagFrame||!this.wantsPlay||
         document.hidden||!v||v.paused||v.seeking||this.resumePending||
         this.sources[this.index]?.type!=='hls'||!/Android/i.test(root.navigator?.userAgent||'')||
         !root.Hls?.isSupported())return false;
      let buffered=false;
      try{
        for(let i=0;i<v.buffered.length;i++){
          if(v.buffered.start(i)<=v.currentTime&&v.buffered.end(i)-v.currentTime>=3){buffered=true;break;}
        }
      }catch(e){return false;}
      if(!buffered)return false;
      this.forceHls=true;
      this.diagnostic('milestone',{reason:'buffered_native_to_hls'});
      this.switchSource(false,true);
      return true;
    }
    async refreshSources(){
      if(this.refreshing||this.destroyed)return;
      this.refreshing=true;this.lastRefresh=Date.now();this.clearTimers();this.diagWaiting=true;
      if(!this.resumePending&&this.video&&this.video.currentTime>0)this.position=this.video.currentTime;
      this.diagnostic('refresh',{reason:'links_expired'});this.status(this.options.simpleRecovery?'film.buffering':'film.switching');
      try{
        const manifest=await this.options.refreshSources();
        if(this.destroyed)return;
        const sources=(manifest.sources||[]).filter(s=>/^https:\/\//.test(s.url));
        if(!sources.length)throw Error('no_sources');
        this.sources=sources;this.sourcesExpireAt=Date.now()+Math.max(60,Number(manifest.expires_in)||14400)*1000-60000;
        this.failedSources.clear();this.index=-1;this.diagnostic('refreshed');
      }catch(e){if(!this.destroyed)this.diagnostic('refresh_failed',{http:Number(e.status)||0,reason:'manifest_failed'});}
      finally{this.refreshing=false;}
      if(!this.destroyed)this.switchSource(false);
    }
    // A native HLS stack can reject both hosts and both renditions within
    // one network interruption. Give the last low stream one spaced retry.
    retryNativeBurst(){
      if(!this.options.burstRecovery||!this.wantsPlay||
         this.engine!=='native'||this.sources[this.index]?.type!=='hls'||this.sources.length<2||
         this.resumeRetryUsed||document.hidden)return false;
      const now=Date.now();
      if(this.diagFrame&&this.quality==='auto')this.nativeBurstAt=now;
      if(this.nativeBurstAt==null||now-this.nativeBurstAt>1000||this.quality!=='360'||
         this.failedSources.size!==this.sources.length-1||this.failedSources.has(this.index))return false;
      this.resumeRetryUsed=true;
      const generation=this.generation;
      this.diagnostic('milestone',{reason:'native_burst_wait'});
      this.status('film.buffering');
      if(root.MediaSource&&!root.Hls)this.options.burstRecovery().catch(()=>{});
      clearTimeout(this.timer);
      const retry=setTimeout(()=>{
        if(this.timer!==retry||this.destroyed||generation!==this.generation)return;
        this.timer=null;
        if(!this.wantsPlay||document.hidden||this.sampleProgress())return;
        if(root.Hls?.isSupported()){
          this.forceHls=true;
          this.diagnostic('milestone',{reason:'native_to_hls'});
        }
        this.switchSource(false,true);
      },1500);
      this.timer=retry;
      return true;
    }
    switchSource(manual,same=false,reconnecting=false,preferLow=false){
      if(manual){this.resumeRoute=null;this.cancelReconnect?.();this.lostRoutes=null;}
      if(this.destroyed||this.refreshing)return;
      if(this.options.refreshSources&&Date.now()>=this.sourcesExpireAt&&Date.now()-this.lastRefresh>60000){this.refreshSources();return;}
      clearTimeout(this.timer);this.timer=null;
      if(!this.resumePending&&this.video&&Number.isFinite(this.video.currentTime)&&this.video.currentTime>0)this.position=this.video.currentTime;
      this.emit('pause');
      if(manual)this.failedSources.clear();
      if(!same&&this.index>=0&&!manual)this.failedSources.add(this.index);
      let next=this.index,automaticLow=false;
      if(!same){
        for(let step=1;step<=this.sources.length;step++){
          const candidate=(this.index+step)%this.sources.length;
          if(!this.failedSources.has(candidate)){next=candidate;break;}
        }
      }
      if(!same&&(preferLow||this.failedSources.size>=this.sources.length)&&this.wantsPlay&&this.quality==='auto'){
        // One low-bandwidth pass per recovery; staying in 360 prevents loops.
        const lowCandidate=this.sources.findIndex(source=>source.lowUrl);
        if(lowCandidate>=0){
          // Native routes failed during playback or a Mac resume. The native
          // loader can remain stuck without a media error; changing rendition
          // alone still uses that loader. Use the already-warmed MSE engine for
          // the existing bounded low pass, not an extra retry cycle.
          if(this.position>=1&&this.engine==='native'&&!this.forceHls&&
             this.sources[this.index]?.type==='hls'&&
             (this.options.desktopDecoderRecovery||this.started&&/Android/i.test(root.navigator?.userAgent||''))&&root.Hls?.isSupported()){
            this.forceHls=true;this.nativeStarvationRecovery=true;
            this.diagnostic('milestone',{reason:'starved_native_to_hls'});
          }
          this.quality='360';automaticLow=true;next=lowCandidate;this.failedSources.clear();
          this.sources.forEach((source,index)=>{if(!source.lowUrl)this.failedSources.add(index);});
        }
      }
      if(!same&&this.failedSources.size>=this.sources.length){
        if(this.alternative)this.alternative.hidden=false;
        const requested=this.wantsPlay;
        if(requested)this.fault('film_unavailable');
        this.exhausted=true;this.wantsPlay=false;this.clearTimers();
        ++this.generation;if(this.video)this.video.pause();
        if(this.options.simpleRecovery&&!requested){
          // An idle metadata failure is not a failed viewing. The next tap retries in place.
          this.retry.hidden=true;this.stallReported=false;
          this.status('');this.start.hidden=false;this.start.disabled=false;
          this.start.textContent=this.options.text(this.started?'film.resume':'film.start');
          return;
        }
        this.wrapper.className='native-film native-film-failed'+(this.wrapper.className.includes('club-video-expanded')?' club-video-expanded':'');
        if(this.options.simpleRecovery){
          this.retry.textContent=this.botFallback?'Попробовать здесь ещё раз':this.options.text('film.try_again');
          this.retry.className=this.botFallback?'native-film-retry':'lec-link-btn access-btn film-retry-main';
        }
        this.status(this.options.simpleRecovery?'film.load_failed':'film.unavailable');
        if(this.botFallback)this.botFallback.hidden=false;
        this.retry.hidden=false;this.panel.hidden=!!this.options.simpleRecovery;this.start.hidden=true;return;
      }
      if(this.options.simpleRecovery&&this.exhausted){
        this.stallReported=false;this.retry.hidden=true;
        if(this.botFallback)this.botFallback.hidden=true;
      }
      this.exhausted=false;this.wrapper.className='native-film'+(this.wrapper.className.includes('club-video-expanded')?' club-video-expanded':'');
      this.deferredNativeError=false;
      this.sourceWaitStarted=null;this.seekLoading=false;this.restoreSeekTarget=null;this.lastUserSeekTarget=null;
      if(!same)this.index=next;
      this.engine='unknown';this.diagFrame=false;this.hlsReports={};this.fragmentTimeoutAt=null;this.diagnostic('source',{reason:automaticLow?'automatic_low':manual&&!reconnecting?'manual':same?'quality':'automatic'});
      const generation=++this.generation;
      // Subsecond startup timestamps are not a useful resume point. Seeking to
      // them on every replacement can strand native HLS before its first frame.
      // Keep meaningful saved positions, including resumes near the end.
      if(this.position>0&&this.position<1)this.position=0;
      this.resumePending=this.position>0;
      const nav=root.navigator||{};
      this.firstPlayingAt=null;
      this.appleColdStart=!this.hasAdvanced&&!this.resumePending&&!this.options.stallMs&&
        this.quality==='auto'&&this.sources.length>1&&this.sources[this.index].type==='hls'&&
        /iPhone|iPad|iPod|Macintosh/i.test(nav.userAgent||'');
      // Keep the same element: WebKit grants playback permission per element.
      if(this.mediaListeners){for(const [name,listener] of this.mediaListeners)this.video.removeEventListener(name,listener);}
      this.mediaListeners=[];
      if(this.hls){this.hls.destroy();this.hls=null;}
      const fresh=!this.video;
      this.awaitingSourceStart=!fresh&&this.wantsPlay;
      const v=this.video||(this.video=document.createElement('video'));
      this.resetPauseExpected=!fresh&&!v.paused;
      if(!fresh){v.pause();v.removeAttribute('src');v.load();}
      v.controls=this.started;v.playsInline=true;v.preload='metadata';
      v.poster=this.options.poster||'';v.setAttribute('playsinline','');v.setAttribute('aria-label',this.options.text('funnel.title'));
      if(fresh)this.wrapper.prepend(v);
      const active=()=>!this.destroyed&&generation===this.generation;
      const on=(name,fn)=>{const listener=()=>{if(active())fn();};this.mediaListeners.push([name,listener]);v.addEventListener(name,listener);};
      for(const stage of ['loadedmetadata','playing','waiting','seeking','seeked']){
        let seen=0;on(stage,()=>{if(seen++<2&&this.milestones++<20)this.diagnostic('milestone',{reason:stage});});
      }
      const restorePosition=()=>{
        if(!this.resumePending||!Number.isFinite(v.duration)||v.duration<=0)return;
        const target=Math.min(this.position,Math.max(0,v.duration-.1));
        // The VOD timeline may arrive after loadedmetadata (initial Infinity).
        // Preserve the target through zero-time callbacks and failed source loads.
        this.resumePending=false;
        try{this.restoreSeekTarget=target;v.currentTime=target;this.position=target;}
        catch(e){this.resumePending=true;}
      };
      on('loadedmetadata',()=>{
        restorePosition();this.emit('loaded');if(!this.wantsPlay)this.status('');
      });
      on('durationchange',restorePosition);
      on('canplay',()=>{
        restorePosition();
        if(this.awaitingSourceStart&&this.wantsPlay&&v.paused)this.play();
      });
      on('play',()=>{
        if(this.deferredNativeError){if(!v.paused)this.play();return;}
        this.lifecycle('play_requested');this.wantsPlay=true;this.arm();
      });
      on('playing',()=>{
        this.awaitingSourceStart=false;
        this.started=true;v.controls=true;this.start.hidden=true;this.start.disabled=false;
        this.wantsPlay=true;this.status('');this.emit('play');
        if(this.appleFirstFrame()){
          if(this.firstPlayingAt==null)this.firstPlayingAt=Date.now();
          // Keep the original help deadline until the clock actually moves.
          this.arm();
        }else this.progress();
      });
      on('timeupdate',()=>this.sampleProgress());
      on('waiting',()=>{if(this.wantsPlay){this.emit('pause');this.status('film.buffering');this.arm();}});
      on('seeking',()=>{
        if(!this.resumePending)this.position=v.currentTime;
        // A new scrub is a new download target, not a continuation of the old
        // stalled segment. Source restoration keeps its existing bounded budget.
        const restoring=this.restoreSeekTarget!=null&&Math.abs(v.currentTime-this.restoreSeekTarget)<.1;
        if(!restoring&&(this.lastUserSeekTarget==null||Math.abs(v.currentTime-this.lastUserSeekTarget)>.1)){
          this.resumeRoute=null;this.fragmentTimeoutAt=null;this.resumeStarved=false;this.lostRoutes=null;
          this.lastUserSeekTarget=v.currentTime;this.sourceWaitStarted=null;this.seekLoading=true;
        }
        this.restoreSeekTarget=null;this.emit('pause');this.clearTimers();this.arm();
      });
      on('pause',()=>{
        const resetPause=this.resetPauseExpected;this.resetPauseExpected=false;
        if(!v.paused||v.error)return;
        // pause()/load() enqueue events. They can arrive on the replacement
        // listeners while native playback is still pending, with paused=true.
        // Consume only the event from our own pause(), not a later user pause.
        // Explicit action('pause') also clears intent before any queued event.
        if(resetPause&&this.awaitingSourceStart&&this.wantsPlay){
          this.diagnostic('milestone',{reason:'source_reset_pause'});this.arm();return;
        }
        this.lifecycle('paused');this.wantsPlay=false;this.clearTimers();this.sourceWaitStarted=null;this.showStart();this.emit('pause');
      });
      on('ended',()=>{if(!v.ended)return;this.wantsPlay=false;this.clearTimers();this.position=v.currentTime;this.diagnostic('ended');this.emit('stop');});
      on('error',()=>{
        const code=v.error&&v.error.code||0;
        // A paused Android film may lose its native playlist while scrubbing
        // in a hidden WebView. Preserve evidence and the seek, but don't
        // start another loader or declare a failed viewing without play intent.
        if(code===4&&this.options.simpleRecovery&&this.diagFrame&&this.engine==='native'&&
           this.sources[this.index]?.type==='hls'&&/Android/i.test(root.navigator?.userAgent||'')&&
           !this.wantsPlay&&v.paused&&(document.hidden||this.deferredNativeError)){
          if(!this.deferredNativeError){
            this.deferredNativeError=true;
            this.diagnostic('milestone',{reason:'paused_native_error',media:code});
          }
          this.showStart();return;
        }
        this.failure('media_error',{media:code});
        if(code===4&&this.retryNativeBurst())return;
        // An identical bitstream on another host does not repair decoding.
        // Try the separately encoded low rendition once, including a failed
        // paused resume. Preserve play intent: preloading must not autoplay.
        if(code===3&&this.engine==='native'&&this.quality==='auto'&&this.sources[this.index]?.lowUrl){
          this.quality='360';this.diagnostic('milestone',{reason:'decode_low'});
          this.switchSource(false,true);return;
        }
        // One bounded decoder fallback per player, retaining the VOD position.
        // Native HLS may reject a playlist even after playback has progressed.
        // Keep the original authorized URL and play intent. Never loop decoders.
        if(code===4&&this.engine==='native'&&this.sources[this.index]?.type==='hls'&&!this.forceHls&&
           (/Android/i.test(root.navigator?.userAgent||'')||this.options.desktopDecoderRecovery)&&root.Hls?.isSupported()){
          this.forceHls=true;this.diagnostic('milestone',{reason:'native_to_hls'});
          this.switchSource(false,true);return;
        }
        this.switchSource(false);
      });
      const source=this.sources[this.index];
      // Native HLS must request cross-origin signed segments in CORS mode.
      if(source.type==='hls')v.crossOrigin='anonymous';else v.removeAttribute('crossorigin');
      const url=this.quality==='360'&&source.lowUrl?source.lowUrl:source.url;
      if(source.type==='hls'&&(this.forceHls||!v.canPlayType('application/vnd.apple.mpegurl'))){
        this.engine='hls';
        if(!root.Hls||!root.Hls.isSupported()){this.failure('unsupported');this.switchSource(false);return;}
        const hls=this.hls=new root.Hls({startLevel:0,startPosition:this.position>0?this.position:-1,maxBufferLength:20,maxMaxBufferLength:40,
          manifestLoadingTimeOut:8000,levelLoadingTimeOut:8000,fragLoadingTimeOut:10000});
        hls.on(root.Hls.Events.ERROR,(_,data)=>{if(active()){
          const reason=String(data.details||'hls_error');
          if(reason==='fragLoadTimeOut')this.fragmentTimeoutAt=Date.now();
          // Never send loader URLs, response bodies, exception messages or signed tokens.
          if((this.hlsReports[reason]||0)<3||data.fatal){this.hlsReports[reason]=(this.hlsReports[reason]||0)+1;this.diagnostic('hls_error',{reason:/^[a-zA-Z_]{1,60}$/.test(reason)?reason:'hls_error',http:Math.max(0,Math.min(599,Number(data.response&&data.response.code)||0)),fatal:!!data.fatal,media_server:root.clubMediaStorage?root.clubMediaStorage(data.frag?.url||data.context?.url||''):'unknown',request_kind:data.frag?'segment':/manifest/i.test(reason)?'manifest':/level/i.test(reason)?'playlist':'unknown'});}
          if(data.fatal){this.diagWaiting=true;this.switchSource(false);}
        }});
        hls.on(root.Hls.Events.MANIFEST_PARSED,()=>{if(active()&&this.wantsPlay)this.play();});
        hls.loadSource(url);hls.attachMedia(v);
      }else{this.engine='native';v.src=url;v.load();}
      this.status(this.wantsPlay?(this.options.simpleRecovery?'film.buffering':'film.switching'):'');
      // During a cold Android decoder switch, play() on the emptied element
      // races HLS attachment and can queue a second pause/AbortError. The
      // manifest handler already plays if this generation still owns intent.
      const waitForManifest=!fresh&&this.engine==='hls'&&this.forceHls&&
        this.options.nativeStartupRecovery&&!this.started&&!this.resumePending&&
        /Android/i.test(nav.userAgent||'');
      if(!this.wantsPlay)this.showStart();
      else if(!waitForManifest)this.play();
      this.arm();
    }
    setQuality(quality){this.recentStalls=[];this.wantsPlay=this.wantsPlay||this.exhausted;this.quality=quality;this.panel.hidden=true;this.switchSource(true,true);}
    showStart(){if(!this.exhausted&&!this.destroyed){this.start.hidden=false;this.start.disabled=false;this.start.textContent=this.options.text(this.started?'film.resume':'film.start');}}
    play(){
      if(this.destroyed)return;
      if(this.deferredNativeError){
        this.deferredNativeError=false;this.wantsPlay=true;
        this.lastProgress=Date.now();
        // switchSource also refreshes expired links and arms the normal
        // foreground deadline. Don't count time spent paused as a stall.
        if(root.Hls?.isSupported()){
          this.forceHls=true;this.diagnostic('milestone',{reason:'native_to_hls'});
          this.switchSource(false,true);
        }else this.switchSource(false);
        return;
      }
      if(!this.diagStarted){this.lastProgress=Date.now();this.diagStarted=true;this.diagnostic('play');}
      if(this.refreshing){this.wantsPlay=true;return;}
      if(this.options.refreshSources&&Date.now()>=this.sourcesExpireAt&&Date.now()-this.lastRefresh>60000){this.wantsPlay=true;this.refreshSources();return;}
      if(this.exhausted){this.wantsPlay=true;this.switchSource(true);return;}
      this.wantsPlay=true;this.start.disabled=true;const generation=this.generation;
      let trace;try{trace=root.ClubAbortDiagnostics?.begin('media_play',this.video);}catch(ignore){}
      const p=this.video.play();
      if(p&&p.catch)p.catch(e=>{
        try{root.ClubAbortDiagnostics?.fail(e,trace,e.name==='AbortError'?'interrupted':'error');}catch(ignore){}
        if(this.destroyed||generation!==this.generation)return;
        this.diagnostic('play_rejected',{reason:e.name==='NotAllowedError'?'autoplay_denied':e.name==='AbortError'?'play_interrupted':'play_failed'});
        if(e.name==='NotAllowedError'){this.wantsPlay=false;this.clearTimers();this.status('film.tap_play');this.showStart();}
      });this.arm();
    }
    action(action,value){
      if(this.destroyed)return;
      if(action==='play')this.play();
      if(action!=='play')this.cancelReconnect?.();
      if(action==='pause'||action==='stop'){this.wantsPlay=false;this.clearTimers();this.video.pause();this.emit('pause');}
      if(action==='seek'&&Number.isFinite(this.video.duration))this.video.currentTime=this.video.duration*value/100;
    }
    destroy(){if(this.destroyed)return;this.cancelReconnect?.();if(this.removeFullscreen)this.removeFullscreen();this.diagnostic('closed');this.destroyed=true;document.removeEventListener('visibilitychange',this.visibilityHandler);++this.generation;this.clearTimers();if(this.hls)this.hls.destroy();this.video.pause();this.video.removeAttribute('src');this.video.load();this.wrapper.remove();this.help.remove();}
  }
  root.ClubFilmPlayer=ClubFilmPlayer;
  if(typeof module!=='undefined')module.exports=ClubFilmPlayer;
})(typeof window!=='undefined'?window:globalThis);
