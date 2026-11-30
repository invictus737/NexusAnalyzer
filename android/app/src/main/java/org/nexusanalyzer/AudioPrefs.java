// SPDX-License-Identifier: AGPL-3.0-or-later
package org.nexusanalyzer;
import org.json.JSONObject;
import java.io.IOException;
final class AudioPrefs {
 final boolean enabled,muted;final int slot,group,id;
 AudioPrefs(JSONObject config)throws IOException {
  enabled=config.optBoolean("audio",true);muted=config.optBoolean("muted",false);slot=config.optInt("slot",0);group=config.optInt("talkgroup",0);id=config.optInt("listenId",0);
  if(slot<0||slot>4||group<0||group>0xffffff||id<0||id>0xffffff)throw new IOException("Invalid audio selection");
 }
}
