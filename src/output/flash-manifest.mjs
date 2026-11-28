// 短闪复核报告的 JSON 形态，只保留可回查的源时刻与判定依据。
export function flashManifest(report, sourceName) {
  return {
    version: 1,
    source: sourceName,
    verified: report.flashes.map(flash => ({
      id: flash.id,
      preTime: flash.preTime,
      brightTime: flash.brightTime,
      postTime: flash.postTime,
      upMs: flash.upMs,
      downMs: flash.downMs,
      spanMs: flash.spanMs,
      areaRatio: Number(flash.areaRatio.toFixed(4)),
      meanPre: Number(flash.meanPre.toFixed(4)),
      meanBright: Number(flash.meanBright.toFixed(4)),
      meanPost: Number(flash.meanPost.toFixed(4)),
      gainBefore: Number(flash.gainBefore.toFixed(4)),
      gainAfter: Number(flash.gainAfter.toFixed(4)),
      correlation: Number(flash.correlation.toFixed(4)),
      bbox: flash.bbox,
      dense: flash.dense,
      groupId: flash.groupId ?? null,
      denseWindow: flash.dense ? flash.windowMemberIds : null
    })),
    denseGroups: report.groups.map(group => ({
      id: group.id,
      memberIds: group.memberIds,
      fromFallbackTime: group.fromFallbackTime,
      toFallbackTime: group.toFallbackTime
    })),
    unverified: report.unverified
  };
}
