import {
  CommandInteraction,
  Constants,
  Guild,
  Member,
  Role,
  VoiceChannel,
  ModalSubmitInteraction,
  InteractionCallbackResponse,
  AnyInteractionChannel,
  Uncached,
  ComponentInteraction,
  MessageComponent,
  MessageActionRow,
  MessageComponentSelectMenuInteractionData,
  ApplicationIntegrationTypes,
  InteractionContextTypes,
} from "oceanic.js";
import Command from "../../../../Base/Command";
import ExtendedClient from "../../../../Base/Client";
import Main from "../../../main/main";
import { createLogEntry } from "../../internals/handler";
import {
  VCModuleData,
  Category,
  Channel,
} from "../../../../Database/interfaces/VCModuleData";

export default class Voicechannel extends Command {
  public type = Constants.ApplicationCommandTypes.CHAT_INPUT;

  constructor(bot: ExtendedClient) {
    super(bot);

    this.commands = ["voicechannel"];
    this.description = "The main Voicechannel command";
    this.example = "voicechannel";
    this.permissions = ["vc.view"];
    this.options = [
      {
        name: "set",
        type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND_GROUP,
        description: "Set voicechannel settings values",
        permissions: ["vc.edit"],
        options: [
          {
            name: "name",
            type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
            description: "Set a new name for the voice channel",
            options: [
              {
                name: "name",
                type: Constants.ApplicationCommandOptionTypes.STRING,
                description: "The new name of the voicechannel",
                required: false,
              },
            ],
          },
          {
            name: "category",
            type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
            description: "Set a category as a Private VC category",
            options: [
              {
                name: "channel",
                type: Constants.ApplicationCommandOptionTypes.CHANNEL,
                description: "The channel",
                required: true,
              },
            ],
          },
          {
            name: "owner",
            type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
            description: "Set the new owner of the channel",
            options: [
              {
                name: "member",
                type: Constants.ApplicationCommandOptionTypes.USER,
                description: "The new owner of the channel",
                required: true,
              },
            ],
          },
          {
            name: "default-names",
            type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
            description:
              "Modify the default channel names when a user joins a VC",
          },
        ],
      },
      {
        name: "lock",
        type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
        description: "Lock the private voice channel",
        permissions: ["vc.lock"],
      },
      {
        name: "unlock",
        type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
        description: "Unlock the private voice channel",
        permissions: ["vc.unlock"],
      },
      {
        name: "information",
        type: Constants.ApplicationCommandOptionTypes.SUB_COMMAND,
        description: "Get information about the channel",
        options: [
          {
            name: "channel",
            type: Constants.ApplicationCommandOptionTypes.CHANNEL,
            description: "The channel you want information on",
            required: false,
          },
        ],
      },
    ];
    this.integrationTypes = [ApplicationIntegrationTypes.GUILD_INSTALL];
    this.contexts = [InteractionContextTypes.GUILD];
  }

  public execute = async (
    interaction: CommandInteraction,
  ): Promise<
    | Awaited<ReturnType<CommandInteraction["createFollowup"]>>
    | InteractionCallbackResponse<AnyInteractionChannel | Uncached>
    | void
  > => {
    const member = interaction.member as Member,
      guild = this.bot.findGuild(interaction.guildID) as Guild,
      data = (await this.bot.getModuleData("VC", {
        guildID: guild.id,
      })) as VCModuleData,
      subcommand = interaction.data.options.raw[0].name,
      mainModule = this.bot.getModule("Main") as Main;

    switch (subcommand) {
      case "set": {
        const suboption = interaction.data.options.getSubCommand(true)[1];

        if (!suboption)
          return interaction.createFollowup({
            content: "Could not find suboption!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        switch (suboption) {
          case "name": {
            if (!member.voiceState?.channelID)
              return interaction.createFollowup({
                content:
                  "You need to be in a Private Voice channel to run this command!",
              });

            const channel: VoiceChannel = this.bot.findChannel(
                guild,
                member.voiceState.channelID,
              ) as VoiceChannel,
              cat: Category | undefined = data.categories.find(
                (c: Category) => c.catID === channel.parentID,
              );

            if (!channel || !cat)
              return interaction.createFollowup({
                content: "Could not find channel.",
                flags: Constants.MessageFlags.EPHEMERAL,
              });

            const channelObj: Channel | undefined = cat.channels.find(
              (c) => c.channelID === channel.id,
            );
            if (!channelObj)
              return interaction.createFollowup({
                content: "That Voice Channel is not a Private Voice Channel!",
              });
            if (channelObj.owner !== member.id)
              return interaction.createFollowup({
                content: "You're not the owner of this voice channel!",
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            if (
              !(await mainModule.handlePermission(
                member,
                "vc.edit.name",
                interaction,
              ))
            )
              return;

            const newName = interaction.data.options.getString("name", false);

            if (!newName)
              return interaction.createModal({
                title: "Set New Channel Name",
                customID: `voicechannel_${interaction.member?.id}_setchannelname`,
                components: [
                  {
                    type: Constants.ComponentTypes.ACTION_ROW,
                    components: [
                      {
                        customID: `voicechannel_${interaction.member?.id}_channelname`,
                        type: Constants.ComponentTypes.TEXT_INPUT,
                        style: Constants.TextInputStyles.SHORT,
                        label: "New Channel Name",
                        maxLength: 32,
                        minLength: 1,
                        required: true,
                      },
                    ],
                  },
                ],
              });

            try {
              await channel.edit({ name: newName });
              return interaction.createFollowup({
                content: `${this.constants.emojis.tick} Successfully changed the name of the channel to \`${newName}\``,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            } catch (e) {
              return interaction.createFollowup({
                content: `${this.constants.emojis.warning.red} Error trying to edit the channel name! Perhaps insufficient permissions?`,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            }
          }

          case "owner": {
            const newOwner = interaction.data.options.getMember("member", true);

            if (!member.voiceState?.channelID)
              return interaction.createFollowup({
                content:
                  "You need to be in a Private Voice channel to run this command!",
                flags: Constants.MessageFlags.EPHEMERAL,
              });

            const channel: VoiceChannel = this.bot.findChannel(
                guild,
                member.voiceState.channelID,
              ) as VoiceChannel,
              cat: Category | undefined = data.categories.find(
                (c: Category) => c.catID === channel.parentID,
              );

            if (!channel || !cat)
              return interaction.createFollowup({
                content: "Could not find channel.",
                flags: Constants.MessageFlags.EPHEMERAL,
              });

            const channelObj: Channel | undefined = cat.channels.find(
              (c) => c.channelID === channel.id,
            );
            if (!channelObj)
              return interaction.createFollowup({
                content: "That Voice Channel is not a Private Voice Channel!",
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            if (
              channelObj.owner !== member.id &&
              !member.permissions.has("ADMINISTRATOR")
            )
              return interaction.createFollowup({
                content: "You're not the owner of this voice channel!",
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            if (
              !(await mainModule.handlePermission(
                member,
                "vc.edit.owner",
                interaction,
              ))
            )
              return;

            if (
              !newOwner ||
              !channel.voiceMembers.map((m) => m.id).includes(newOwner.id)
            )
              return interaction.createFollowup({
                content: "The user is not in the voice channel!",
                flags: Constants.MessageFlags.EPHEMERAL,
              });

            channelObj.owner = newOwner.id;

            try {
              await this.bot.updateModuleData("VC", data, {
                guildID: guild.id,
              });

              await createLogEntry(this.bot, "newOwner", channel, member, {
                newOwner,
              });

              // message the new owner
              // but only if they have vc notifications enabled

              const newOwnerData = await this.bot.getModuleData("User", {
                userID: newOwner.id,
              });
              const oldOwnerData = await this.bot.getModuleData("User", {
                userID: member.id,
              });

              if (newOwnerData?.notifications?.vc) {
                const newOwnerDM = await newOwner.user.createDM();
                await newOwnerDM.createMessage({
                  content: `${this.constants.emojis.warning.yellow} You are now the owner of \`${channel.name}\` in \`${channel.guild.name}\`!`,
                });
              }
              if (oldOwnerData?.notifications?.vc) {
                const oldOwnerDM = await member.user.createDM();
                await oldOwnerDM.createMessage({
                  content: `${this.constants.emojis.warning.yellow} Ownership of \`${channel.name}\` has been transferred to \`${newOwner.tag}\` for \`${channel.guild.name}\`!`,
                });
              }

              return interaction.createFollowup({
                content: `${this.constants.emojis.tick} Successfully transferred ownership of Private Channel to \`${newOwner.username}\``,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            } catch (e) {
              return interaction.createFollowup({
                content: `${this.constants.emojis.warning.red} Error trying to edit the channel owner!`,
              });
            }
          }

          case "category": {
            const channel = interaction.data.options.getChannel(
              "channel",
              true,
            );

            if (channel.type !== Constants.ChannelTypes.GUILD_CATEGORY)
              return interaction.createFollowup({
                content: "That channel is not a category!",
              });

            const categories: Category[] = data.categories;

            if (categories.map((c) => c.catID).includes(channel.id))
              return interaction.createFollowup({
                content:
                  "That category already exists as a Private Voice Channel Category!",
              });
            if (
              !(await mainModule.handlePermission(
                member,
                "vc.edit.category",
                interaction,
              ))
            )
              return;

            const voice = await guild.createChannel(
                Constants.ChannelTypes.GUILD_VOICE,
                {
                  name: "Join to create private channel",
                  parentID: channel.id,
                },
              ),
              newCat: Category = {
                catID: channel.id,
                channelID: voice.id,
                channels: [],
              };

            categories.push(newCat);

            try {
              await this.bot.updateModuleData("VC", data, {
                guildID: guild.id,
              });
              await interaction.createFollowup({
                content: `${this.constants.emojis.tick} Successfully made \`${channel.name}\` a Private VC category. You can manually rename \`${voice.name}\` to change the name.`,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
              return interaction.createFollowup({
                content: `${this.bot.constants.emojis.warning.yellow} To remove the channel, simply delete the channel.`,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            } catch (e) {
              return interaction.createFollowup({
                content: `${this.constants.emojis.warning.red} Error trying to add category!`,
                flags: Constants.MessageFlags.EPHEMERAL,
              });
            }
          }

          case "default-names": {
            if (
              !(await mainModule.handlePermission(
                member,
                "vc.edit.defaultnames",
                interaction,
              ))
            )
              return;

            return interaction.createFollowup({
              components: this.defaultNamesPanel(
                member.id,
                data.defaultName.channel,
              ),
              // {user} renders as a mention, don't actually ping anyone
              allowedMentions: { users: false },
              flags: Constants.MessageFlags.IS_COMPONENTS_V2,
            });
          }
        }

        break;
      }

      case "lock": {
        if (!member.voiceState?.channelID)
          return interaction.createFollowup({
            content:
              "You need to be in a Private Voice channel to run this command!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channel: VoiceChannel = this.bot.findChannel(
            guild,
            member.voiceState.channelID,
          ) as VoiceChannel,
          cat: Category | undefined = data.categories.find(
            (c: Category) => c.catID === channel.parentID,
          );

        if (!channel || !cat)
          return interaction.createFollowup({
            content: "Could not find channel.",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channelObj: Channel | undefined = cat.channels.find(
          (c) => c.channelID === channel.id,
        );
        if (!channelObj)
          return interaction.createFollowup({
            content: "That Voice Channel is not a Private Voice Channel!",
          });
        if (channelObj.owner !== member.id)
          return interaction.createFollowup({
            content: "You're not the owner of this voice channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        if (
          !(await mainModule.handlePermission(member, "vc.lock", interaction))
        )
          return;

        if (channelObj.locked)
          return interaction.createFollowup({
            content: "This channel is already locked!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        channelObj.locked = true;

        try {
          const existingOverwrites = channel.permissionOverwrites.map((p) => ({
            id: p.id,
            type: p.type,
            allow: Number(p.allow.toString()),
            deny: Number(p.deny.toString()),
          }));

          for (const overwrite of existingOverwrites)
            await channel.editPermission(overwrite.id, {
              allow: BigInt(35652096),
              deny: BigInt(1048576),
              type: overwrite.type,
            });

          await channel.editPermission(
            (this.bot.findRole(guild, "@everyone") as Role).id,
            {
              allow: BigInt(35652096),
              deny: BigInt(1048576),
              type: Constants.OverwriteTypes.ROLE,
            },
          );

          await this.bot.updateModuleData("VC", data, { guildID: guild.id });
          return interaction.createFollowup({
            content: `${this.bot.constants.emojis.tick} Locked channel!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        } catch (e) {
          return interaction.createFollowup({
            content: `${this.constants.emojis.warning.red} Error trying to lock channel!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        }
      }

      case "unlock": {
        if (!member.voiceState?.channelID)
          return interaction.createFollowup({
            content:
              "You need to be in a Private Voice channel to run this command!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channel: VoiceChannel = this.bot.findChannel(
            guild,
            member.voiceState.channelID,
          ) as VoiceChannel,
          cat: Category | undefined = data.categories.find(
            (c: Category) => c.catID === channel.parentID,
          );

        if (!channel || !cat)
          return interaction.createFollowup({
            content: "Could not find channel.",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channelObj: Channel | undefined = cat.channels.find(
          (c) => c.channelID === channel.id,
        );
        if (!channelObj)
          return interaction.createFollowup({
            content: "That Voice Channel is not a Private Voice Channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        if (channelObj.owner !== member.id)
          return interaction.createFollowup({
            content: "You're not the owner of this voice channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        if (
          !(await mainModule.handlePermission(member, "vc.unlock", interaction))
        )
          return;

        channelObj.locked = false;

        try {
          for (const overwrite of channelObj.parentOverwrites)
            await channel.editPermission(overwrite.id, {
              allow: overwrite.allow,
              deny: overwrite.deny,
              type: overwrite.type,
            });

          await channel.editPermission(
            (this.bot.findRole(guild, "@everyone") as Role).id,
            {
              allow: undefined,
              deny: undefined,
              type: Constants.OverwriteTypes.ROLE,
            },
          );

          await this.bot.updateModuleData("VC", data, { guildID: guild.id });
          return interaction.createFollowup({
            content: `${this.bot.constants.emojis.tick} Unlocked channel!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        } catch (e) {
          return interaction.createFollowup({
            content: `${this.constants.emojis.warning.red} Error trying to unlock channel!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        }
      }

      case "information": {
        let channel = interaction.data.options.getChannel("channel", false) as
          | VoiceChannel
          | undefined;

        if (!channel && member.voiceState?.channelID)
          channel = this.bot.getChannel(member.voiceState.channelID);
        else if (!channel)
          return interaction.createFollowup({
            content:
              "Specify or join a private voice channel to the information of a channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const cat: Category | undefined = data.categories.find(
          (c: Category) => c.catID === channel?.parentID,
        );

        if (!cat)
          return interaction.createFollowup({
            content: "That's not a Private Voice Channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channelObj: Channel | undefined = cat.channels.find(
          (c) => c.channelID === channel?.id,
        );

        if (!channelObj)
          return interaction.createFollowup({
            content: "That's not a Private Voice Channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const owner: Member | undefined = this.bot.findMember(
          guild,
          channelObj.owner,
        );

        if (!owner)
          return interaction.createFollowup({
            content: "Could not find the owner of this channel!",
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const components = await createLogEntry(
          this.bot,
          "information",
          channel as VoiceChannel,
          member,
          {
            skipLog: true,
            owner,
            locked: channelObj.locked,
            createdAt: channelObj.createdAt,
          },
        );

        return interaction.createFollowup({
          components: components as MessageComponent[],
          flags: Constants.MessageFlags.IS_COMPONENTS_V2,
        });
      }
    }
  };

  // string select can only hold 25 options
  private readonly maxDefaultNames = 25;

  private defaultNamesPanel = (
    memberID: string,
    names: string[],
    view: "home" | "edit" | "remove" = "home",
  ): MessageComponent[] => {
    const options = names.map((n, i) => ({
        label: n.slice(0, 100),
        value: i.toString(),
      })),
      back: MessageActionRow = {
        type: Constants.ComponentTypes.ACTION_ROW,
        components: [
          {
            type: Constants.ComponentTypes.BUTTON,
            style: Constants.ButtonStyles.SECONDARY,
            label: "Back",
            customID: `voicechannel_${memberID}_defaultnameshome`,
          },
        ],
      };

    let rows: MessageActionRow[];

    switch (view) {
      case "edit": {
        rows = [
          {
            type: Constants.ComponentTypes.ACTION_ROW,
            components: [
              {
                type: Constants.ComponentTypes.STRING_SELECT,
                customID: `voicechannel_${memberID}_defaultnameseditselect`,
                placeholder: "Choose a name to edit",
                minValues: 1,
                maxValues: 1,
                options,
              },
            ],
          },
          back,
        ];
        break;
      }
      case "remove": {
        rows = [
          {
            type: Constants.ComponentTypes.ACTION_ROW,
            components: [
              {
                type: Constants.ComponentTypes.STRING_SELECT,
                customID: `voicechannel_${memberID}_defaultnamesremoveselect`,
                placeholder: "Choose names to remove",
                minValues: 1,
                // at least one name has to survive
                maxValues: Math.max(names.length - 1, 1),
                disabled: names.length <= 1,
                options,
              },
            ],
          },
          back,
        ];
        break;
      }
      default: {
        rows = [
          {
            type: Constants.ComponentTypes.ACTION_ROW,
            components: [
              {
                type: Constants.ComponentTypes.BUTTON,
                style: Constants.ButtonStyles.SUCCESS,
                label: "Add",
                customID: `voicechannel_${memberID}_defaultnamesadd`,
                disabled: names.length >= this.maxDefaultNames,
              },
              {
                type: Constants.ComponentTypes.BUTTON,
                style: Constants.ButtonStyles.PRIMARY,
                label: "Edit",
                customID: `voicechannel_${memberID}_defaultnamesedit`,
              },
              {
                type: Constants.ComponentTypes.BUTTON,
                style: Constants.ButtonStyles.DANGER,
                label: "Remove",
                customID: `voicechannel_${memberID}_defaultnamesremove`,
                disabled: names.length <= 1,
              },
            ],
          },
        ];
      }
    }

    return [
      {
        type: Constants.ComponentTypes.CONTAINER,
        components: [
          {
            type: Constants.ComponentTypes.TEXT_DISPLAY,
            content: "# Default Channel Names",
          },
          {
            type: Constants.ComponentTypes.TEXT_DISPLAY,
            content:
              "A random name from this list is used when someone creates a private channel.",
          },
          {
            type: Constants.ComponentTypes.TEXT_DISPLAY,
            content: names
              .map((n) => `- ${n.replace(/\{user\}/g, `<@${memberID}>`)}`)
              .join("\n"),
          },
        ],
      },
      ...rows,
    ];
  };

  private openDefaultNameModal = async (
    component: ComponentInteraction,
    index?: number,
    current?: string,
  ): Promise<void> => {
    await component.createModal({
      title: index === undefined ? "Add Default Name" : "Edit Default Name",
      // index rides along in the custom id so the submit knows what to replace
      customID: `voicechannel_${component.user.id}_defaultnamessubmit${index === undefined ? "" : `_${index}`}`,
      components: [
        {
          type: Constants.ComponentTypes.LABEL,
          label: "Channel Name",
          description: "{user} gets replaced with the channel owner's username",
          component: {
            type: Constants.ComponentTypes.TEXT_INPUT,
            customID: `voicechannel_${component.user.id}_defaultname`,
            style: Constants.TextInputStyles.SHORT,
            placeholder: "{user}'s channel",
            value: current,
            maxLength: 100,
            minLength: 1,
            required: true,
          },
        },
      ],
    });
  };

  readonly skipDeferUpdate = (component: ComponentInteraction): boolean =>
    ["defaultnamesadd", "defaultnameseditselect"].includes(
      component.data.customID.split("_")[2],
    );

  readonly update = async (
    component: ComponentInteraction,
  ): Promise<Awaited<
    ReturnType<ComponentInteraction["createFollowup"]>
  > | void> => {
    switch (component.data.customID.split("_")[2]) {
      case "defaultnamesadd": {
        await this.openDefaultNameModal(component);
        break;
      }

      case "defaultnameseditselect": {
        const index = Number(
            (
              component.data as MessageComponentSelectMenuInteractionData
            ).values.getStrings()[0],
          ),
          names = (
            (await this.bot.getModuleData("VC", {
              guildID: component.guildID as string,
            })) as VCModuleData
          ).defaultName.channel;

        // not deferred, so this has to be the first response
        if (names[index] === undefined) {
          await component.createMessage({
            content: `${this.bot.constants.emojis.x} That name doesn't exist anymore`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
          return;
        }

        await this.openDefaultNameModal(component, index, names[index]);
        break;
      }

      case "defaultnameshome":
      case "defaultnamesedit":
      case "defaultnamesremove": {
        const names = (
            (await this.bot.getModuleData("VC", {
              guildID: component.guildID as string,
            })) as VCModuleData
          ).defaultName.channel,
          view = component.data.customID.split("_")[2].replace(
            "defaultnames",
            "",
          ) as "home" | "edit" | "remove";

        await component.editOriginal({
          components: this.defaultNamesPanel(component.user.id, names, view),
          allowedMentions: { users: false },
        });
        break;
      }

      case "defaultnamesremoveselect": {
        const guildID = component.guildID as string,
          data = (await this.bot.getModuleData("VC", {
            guildID,
          })) as VCModuleData,
          indexes = (
            component.data as MessageComponentSelectMenuInteractionData
          ).values
            .getStrings()
            .map(Number),
          remaining = data.defaultName.channel.filter(
            (_, i) => !indexes.includes(i),
          );

        // stale panel could still try to nuke everything
        if (!remaining.length)
          return component.createFollowup({
            content: `${this.bot.constants.emojis.x} At least one default name has to stay`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        data.defaultName.channel = remaining;

        try {
          await this.bot.updateModuleData("VC", data, { guildID });
        } catch (e) {
          return component.createFollowup({
            content: `${this.constants.emojis.warning.red} Error trying to remove default names!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
        }

        await component.editOriginal({
          components: this.defaultNamesPanel(component.user.id, remaining),
          allowedMentions: { users: false },
        });
        break;
      }

      case "information": {
        // validate the channel
        const channelID = component.data.customID.split("_")[3],
          channel: VoiceChannel = this.bot.findChannel(
            this.bot.findGuild(component.guildID as string) as Guild,
            channelID,
          ) as VoiceChannel;

        if (!channel)
          return component.createFollowup({
            content: `${this.bot.constants.emojis.x} Channel not found`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const channelObj: Channel | undefined = (
          (await this.bot.getModuleData("VC", {
            guildID: channel.guild.id,
          })) as VCModuleData
        ).categories
          .find((c) => c.catID === channel.parentID)
          ?.channels.find((c) => c.channelID === channel.id);

        if (!channelObj)
          return component.createFollowup({
            content: `${this.bot.constants.emojis.x} Channel Data not found`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        const owner = this.bot.findMember(channel.guild, channelObj.owner),
          components = await createLogEntry(
            this.bot,
            "information",
            channel,
            component.member as Member,
            {
              skipLog: true,
              owner,
              locked: channelObj.locked,
              createdAt: channelObj.createdAt,
            },
          );

        if (!components)
          return component.createFollowup({
            content: `${this.bot.constants.emojis.x} Error creating information`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });

        await component.createFollowup({
          components,
          flags:
            Constants.MessageFlags.IS_COMPONENTS_V2 |
            Constants.MessageFlags.EPHEMERAL,
        });

        break;
      }
      default: {
        component.createFollowup({
          content: `${this.bot.constants.emojis.x} Unknown Command`,
          flags: Constants.MessageFlags.EPHEMERAL,
        });
      }
    }
  };

  readonly modalSubmit = async (
    modal: ModalSubmitInteraction<AnyInteractionChannel | Uncached>,
  ): Promise<void> => {
    const action = modal.data.customID.split("_")[2];

    // default names modal came off the panel, so update that instead of a new reply
    if (action === "defaultnamessubmit") await modal.deferUpdate();
    else modal.defer(Constants.MessageFlags.EPHEMERAL);

    switch (action) {
      case "defaultnamessubmit": {
        const name = modal.data.components
            .getTextInputComponent(`voicechannel_${modal.user.id}_defaultname`)
            ?.value.trim(),
          indexArg = modal.data.customID.split("_")[3],
          guildID = modal.guildID as string,
          data = (await this.bot.getModuleData("VC", {
            guildID,
          })) as VCModuleData,
          names = data.defaultName.channel;

        if (!name) {
          await modal.createFollowup({
            content: `${this.bot.constants.emojis.x} The name can't be empty`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
          return;
        }

        if (indexArg === undefined) {
          if (names.length >= this.maxDefaultNames) {
            await modal.createFollowup({
              content: `${this.bot.constants.emojis.x} You can only have ${this.maxDefaultNames} default names`,
              flags: Constants.MessageFlags.EPHEMERAL,
            });
            return;
          }
          names.push(name);
        } else {
          const index = Number(indexArg);
          if (names[index] === undefined) {
            await modal.createFollowup({
              content: `${this.bot.constants.emojis.x} That name doesn't exist anymore`,
              flags: Constants.MessageFlags.EPHEMERAL,
            });
            return;
          }
          names[index] = name;
        }

        try {
          await this.bot.updateModuleData("VC", data, { guildID });
        } catch (e) {
          await modal.createFollowup({
            content: `${this.constants.emojis.warning.red} Error trying to save the default name!`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
          return;
        }

        await modal.editOriginal({
          components: this.defaultNamesPanel(modal.user.id, names),
          allowedMentions: { users: false },
        });
        return;
      }

      case "setchannelname": {
        const newName = modal.data.components.getTextInputComponent(
          "voicechannel_" + modal.member?.id + "_channelname",
        )?.value;

        const channelID = modal.member?.voiceState?.channelID ?? "";
        const channel: VoiceChannel = this.bot.findChannel(
          this.bot.findGuild(modal.guildID as string) as Guild,
          channelID,
        ) as VoiceChannel;

        try {
          await channel.edit({ name: newName });
          modal.createFollowup({
            content: `${this.constants.emojis.tick} Successfully changed the name of the channel to \`${newName}\``,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
          return;
        } catch (e) {
          modal.createFollowup({
            content: `${this.constants.emojis.warning.red} Error trying to edit the channel name! Perhaps insufficient permissions?`,
            flags: Constants.MessageFlags.EPHEMERAL,
          });
          return;
        }
        break;
      }
    }
  };
}
