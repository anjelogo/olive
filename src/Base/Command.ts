import { FollowupMessageInteractionResponse, InitialMessagedInteractionResponse } from "oceanic.js/dist/lib/util/interactions/MessageInteractionResponse";
import { Constants, ApplicationCommandTypes, ApplicationIntegrationTypes, InteractionContextTypes, CommandInteraction, ComponentInteraction, Message, ApplicationCommandOptions, ModalSubmitInteraction, InteractionCallbackResponse, AnyInteractionChannel, Uncached, AutocompleteInteraction } from "oceanic.js";
import { Constants as CustomConstants } from "../resources/interfaces";
import ExtendedClient from "./Client";

export type Options =  ApplicationCommandOptions & {
  permissions?: string[];
  requirePerms?: string[];
  options?: Options[];
}

export default abstract class Command {

  public abstract type: ApplicationCommandTypes;
  public disabled = false;
  public commands: string[];
  public description: string;
  public example: (string | null);
  public enabled: boolean;
  public devOnly: boolean;
  public category: string;
  public noDefer: boolean;
  public permissions?: string[];
  public requirePerms?: keyof typeof Constants.Permissions;
  public options?: Options[];
  
  public constants: CustomConstants;
  public guildSpecific?: string[];
  public abstract execute: (interaction: CommandInteraction) => Promise<InitialMessagedInteractionResponse<CommandInteraction | ComponentInteraction> | FollowupMessageInteractionResponse<CommandInteraction | ComponentInteraction> | InteractionCallbackResponse<AnyInteractionChannel | Uncached> | undefined | void> | undefined;
  public update?: (component: ComponentInteraction) => Promise<FollowupMessageInteractionResponse<CommandInteraction | ComponentInteraction> | Message | undefined | void> | undefined;
  // modals have to be the first response, so these components can't get deferred
  public skipDeferUpdate?: (component: ComponentInteraction) => boolean;
  public modalSubmit?: (modal: ModalSubmitInteraction) => Promise<FollowupMessageInteractionResponse<CommandInteraction | ComponentInteraction> | Message | undefined | void> | undefined;
  public autocomplete?: (interaction: AutocompleteInteraction) => Promise<Promise<InteractionCallbackResponse<AnyInteractionChannel | Uncached>> | void>;
  public integrationTypes?: Array<ApplicationIntegrationTypes>;
  public contexts?: Array<InteractionContextTypes>;
  public tags?: string[];

  readonly bot: ExtendedClient;

  constructor(bot: ExtendedClient) {
    this.commands = [];
    this.description = "No Description Available";
    this.example = "No Example Available";
    this.enabled = true;
    this.devOnly = false;
    this.bot = bot;
    this.constants = bot.constants;
    this.category = "Uncategorized";
    this.noDefer = false;
  }

}