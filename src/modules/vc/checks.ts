import { CategoryChannel, Guild, Member, VoiceChannel } from "oceanic.js";
import ExtendedClient from "../../Base/Client";
import { Category, VCModuleData } from "../../Database/interfaces/VCModuleData";
import { create } from "./internals/handler";
import VC from "./main";

export default class Checks {

  readonly bot: ExtendedClient;
  readonly module: VC;

  constructor(bot: ExtendedClient, Module: VC) {
    this.bot = bot;
    this.module = Module;
  }

  readonly run = async (): Promise<string> => {
    const data = await this.bot.getAllData("VC") as VCModuleData[],
      promises = [];

    let deletedGuilds = 0,
      deletedChannels = 0,
      createdChannels = 0,
      failed = 0;

    async function deleteGuild(checks: Checks, guild: string) {
      if (!guild) return;

      try {
        await checks.bot.db.get("VC").findOneAndDelete({ guildID: guild});
        deletedGuilds++;
      } catch (e) {
        failed++;
      }
    }

    async function deleteCategory(checks: Checks, guildData: VCModuleData, channel: string) {
      if (!guildData) return;
    
      const i = guildData.categories.findIndex((c) => c.catID === channel);
      if (i > -1) guildData.categories.splice(i, 1);

      try {
        await checks.bot.updateModuleData("VC", guildData, { guildID: guildData.guildID });
        deletedChannels++;
      } catch (e) {
        failed++;
      }
    }

    async function deleteChannel(checks: Checks, guildData: VCModuleData, catData: Category, channel: string) {
      if (!guildData || !catData)
        return;
    
      const i = catData.channels.findIndex((c) => c.channelID === channel);
      if (i > -1) catData.channels.splice(i, 1);
    
      try {
        await checks.bot.updateModuleData("VC", guildData, { guildID: guildData.guildID });
        deletedChannels++;
      } catch (e) {
        failed++;
      }
    
    }

    if (data.length) {
      for (const guildData of data) {
        const guild: Guild = this.bot.findGuild(guildData.guildID) as Guild;

        if (!guild) {
          promises.push(deleteGuild(this, guildData.guildID));
          continue;
        }
  
        if (!guildData.categories.length)
          continue;
  
        for (const catData of guildData.categories) {
          const category: CategoryChannel = this.bot.findChannel(guild, catData.catID) as CategoryChannel,
            joinChannel: VoiceChannel = this.bot.findChannel(guild, catData.channelID) as VoiceChannel;
  
          if (!category || !joinChannel) {

            if (!category && joinChannel)
              await joinChannel.delete();

            promises.push(deleteCategory(this, guildData, catData.catID));
            continue;
          } else if (joinChannel && category && joinChannel.voiceMembers.size > 0) {
            const members = joinChannel.voiceMembers.map((m) => m.id);

            for (const m of members) {
              const member: Member = this.bot.findMember(guild, m) as Member;

              if (member) {
                promises.push(create(this.bot, member, joinChannel));
                createdChannels++;
                continue;
              }
            }
          }
  
          if (!catData.channels.length)
            continue;
  
          for (const channelData of catData.channels) {
            const channel: VoiceChannel = this.bot.findChannel(guild, channelData.channelID) as VoiceChannel;
  
            if (!channel || (channel && channel.voiceMembers.size < 1)) {

              if (channel) await channel.delete();

              promises.push(deleteChannel(this, guildData, catData, channelData.channelID));
              continue;
            }
          }
        }
      }
    }

    await Promise.all(promises);

    return `${deletedGuilds} Guilds Deleted. ${deletedChannels} Channels Deleted. ${createdChannels} Channels Created. ${failed} Failed Operations.`;

  };

  
  readonly checkVersion = async (newVersion: string): Promise<string> => {
    const data = await this.bot.getAllData("VC") as VCModuleData[],
      promises = [];

    if (data.length) {
      for (const guildData of data) {
        if (guildData.version === this.module.version) continue;

        switch (guildData.version) {

        case "0.0":
        case "1.0":
        case "1.1":
        case "1.2":
        case "1.3": {
          //Migrates from 1.0 to 1.4
          // Removes defaultName.category and defaultName.channel is array type
          if (guildData.version === newVersion) continue;

          // Records may already hold the array shape (or a nested one from a past bad migration)
          const channel: unknown = guildData.defaultName?.channel;

          const newDataStruct: VCModuleData = {
            ...guildData,
            version: newVersion,
            defaultName: {
              channel: Array.isArray(channel)
                ? (channel.flat(Infinity) as string[])
                : [channel as string || "{user}'s Private Channel"]
            }
          };

          delete newDataStruct.defaultName.category;

          promises.push(this.bot.updateModuleData("VC", newDataStruct, { guildID: guildData.guildID }));
          break;
        }
        }
      }
    }

    await Promise.all(promises);

    return `${promises.length} Guild(s) Versions Migrated.`;
  };

}