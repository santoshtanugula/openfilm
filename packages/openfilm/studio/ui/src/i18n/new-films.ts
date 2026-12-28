/* The creator studio's New films: what was made while the person was away, and those they said to post. */
const labels = {
  title: ['New films', '新成片', '新しい作品', '새 영상', 'Vídeos nuevos'],
  one: ['One film was made while you were away.', '你离开时，做好了 1 部片子。', '離れている間に、1 本できました。', '자리를 비운 사이 영상 1편이 완성됐어요.', 'Se hizo un vídeo mientras no estabas.'],
  many: ['{n} films were made while you were away.', '你离开时，做好了 {n} 部片子。', '離れている間に、{n} 本できました。', '자리를 비운 사이 영상 {n}편이 완성됐어요.', 'Se hicieron {n} vídeos mientras no estabas.'],
  noticeOne: ['1 new film', '1 部新成片', '新しい作品 1 本', '새 영상 1편', '1 vídeo nuevo'],
  noticeMany: ['{n} new films', '{n} 部新成片', '新しい作品 {n} 本', '새 영상 {n}편', '{n} vídeos nuevos'],
  noticeHint: ['Made while you were away', '你离开时做好的', '離れている間に完成', '자리를 비운 사이 완성', 'Hechos mientras no estabas'],
  toPost: ['{n} to post', '{n} 部待发布', '投稿待ち {n} 本', '게시할 영상 {n}편', '{n} por publicar'],
  toPostHint: ['Choose where each one goes', '选择各自的发布平台', '投稿先を選んでください', '게시할 곳을 선택하세요', 'Elige dónde publicar cada uno'],
  putAway: ['Put away', '收起', '閉じる', '치우기', 'Quitar'],
  skip: ['Skip', '跳过', 'スキップ', '건너뛰기', 'Omitir'],
  post: ['Post it', '发布', '投稿する', '게시하기', 'Publicar'],
  undo: ['Undo', '撤销', '元に戻す', '실행 취소', 'Deshacer'],
  edit: ['Open in the editor', '在编辑器中打开', 'エディターで開く', '편집기에서 열기', 'Abrir en el editor'],
  play: ['Play', '播放', '再生', '재생', 'Reproducir'],
  pause: ['Pause', '暂停', '一時停止', '일시정지', 'Pausar'],
  mute: ['Mute', '静音', 'ミュート', '음소거', 'Silenciar'],
  unmute: ['Unmute', '取消静音', 'ミュート解除', '음소거 해제', 'Activar sonido'],
  unplayable: ['This film can’t be played here. Open it in the editor to see why.', '这部片子无法在此播放。请在编辑器中打开查看原因。', 'ここでは再生できません。エディターで開いて確認してください。', '여기서는 재생할 수 없습니다. 편집기에서 열어 이유를 확인하세요.', 'Este vídeo no se puede reproducir aquí. Ábrelo en el editor para ver por qué.'],
  finished: ['Finished {when}', '{when} 完成', '{when} に完成', '{when} 완성', 'Terminado: {when}'],
  place: ['{i} of {n}', '第 {i} 部，共 {n} 部', '{n} 本中 {i} 本目', '{n}편 중 {i}번째', '{i} de {n}'],
  readyTitle: ['Ready to post', '准备发布', '投稿の準備', '게시 준비', 'Listos para publicar'],
  readyHint: ['Choose where each film goes and check its caption. You press publish on each site yourself.', '为每部片子选择平台并核对文案。最后由你在各平台确认发布。', '投稿先を選び、投稿文を確認してください。公開は各サイトでご自身が行います。', '영상마다 게시할 곳을 고르고 문구를 확인하세요. 마지막 게시 버튼은 각 사이트에서 직접 누릅니다.', 'Elige dónde va cada vídeo y revisa su texto. En cada sitio, publicar lo pulsas tú.'],
  back: ['Back to new films', '返回新成片', '新しい作品に戻る', '새 영상으로 돌아가기', 'Volver a vídeos nuevos'],
  waiting: ['Waiting to make the video', '等待导出视频', '動画の書き出し待ち', '영상 내보내기 대기 중', 'En espera para crear el vídeo'],
  making: ['Making the video, {n}%', '正在导出视频 {n}%', '動画を書き出し中 {n}%', '영상 내보내는 중 {n}%', 'Creando el vídeo, {n} %'],
  made: ['Video ready', '视频已就绪', '動画の準備ができました', '영상 준비 완료', 'Vídeo listo'],
  failed: ['The video could not be made', '视频导出失败', '動画を書き出せませんでした', '영상을 내보내지 못했습니다', 'No se pudo crear el vídeo'],
  gone: ['The video is no longer there', '视频文件已不在', '動画ファイルが見つかりません', '영상 파일이 더 이상 없습니다', 'El vídeo ya no está'],
  again: ['Make it again', '重新导出', 'もう一度書き出す', '다시 내보내기', 'Crear de nuevo'],
  choose: ['Choose where to post', '选择发布平台', '投稿先を選ぶ', '게시할 곳 선택', 'Elegir dónde publicar'],
  remove: ['Take {name} off this list', '从列表移除 {name}', '{name} をリストから外す', '목록에서 {name} 빼기', 'Quitar {name} de la lista'],
  emptyTitle: ['Nothing new yet', '暂无新成片', '新しい作品はまだありません', '아직 새 영상이 없습니다', 'Aún no hay nada nuevo'],
  emptyHint: ['Ask an agent for a film and leave it to work. What it makes while you’re away waits here for your yes.', '让智能体去做片子，你去忙别的。你离开时做好的成片会在这里等你点头。', 'エージェントに動画作りを頼んで離れても大丈夫。できた作品がここで待っています。', '에이전트에게 영상을 맡기고 자리를 비우세요. 그사이 완성된 영상이 여기서 기다립니다.', 'Pide un vídeo a un agente y déjalo trabajar. Lo que haga mientras no estás te espera aquí.'],
  allSkipped: ['That was all of them', '都看完了', 'これですべてです', '모두 확인했습니다', 'Eso era todo'],
  allSkippedHint: ['The films you skipped are still in your projects.', '跳过的片子仍在你的项目里。', 'スキップした作品はプロジェクトに残っています。', '건너뛴 영상은 프로젝트에 그대로 있습니다.', 'Los vídeos que omitiste siguen en tus proyectos.'],
} satisfies Record<string, [string, string, string, string, string]>;

export function newFilmsWords(language: string) {
  const i = ['en', 'zh-CN', 'ja', 'ko', 'es'].indexOf(language);
  return (key: keyof typeof labels, vars: Record<string, string | number> = {}) =>
    (labels[key][i] ?? labels[key][0]).replace(/\{(\w+)\}/g, (all, name: string) => String(vars[name] ?? all));
}
