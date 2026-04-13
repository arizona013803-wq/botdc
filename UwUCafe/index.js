const {
    Client,
    GatewayIntentBits,
    Partials,
    Events,
    REST,
    Routes,
    Collection
} = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const db = require('./db');
const { buildPanelEmbed, getPanelRow, buildEndDutyMessage } = require('./panel');
const { formatDuration, sendTabletLog } = require('./utils');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

let panelMessageId = null;
let panelRefreshInterval = null;

function updateBotStatus() {
    const onDuty = db.getAllByStatus('duty');
    if (onDuty.length > 0) {
        client.user.setActivity(`${onDuty.length} kelner/ów na służbie`, { type: 3 });
    } else {
        client.user.setActivity('Brak kelnerów na służbie', { type: 3 });
    }
}

const PANEL_CHANNEL_ID = '1481742499339964497';
const LOG_CHANNEL_ID = '1481743328289624186';

async function sendOrEditPanel(channel) {
    const messages = await channel.messages.fetch({ limit: 10 });
    const botMessage = messages.find(m => m.author.id === client.user.id && m.embeds.length > 0);

    const embed = buildPanelEmbed();
    if (botMessage) {
        await botMessage.edit({ embeds: [embed], components: [getPanelRow()] });
        return botMessage.id;
    } else {
        const sent = await channel.send({ embeds: [embed], components: [getPanelRow()] });
        return sent.id;
    }
}

client.once('clientReady', async () => {
    console.log(`Zalogowano jako ${client.user.tag}!`);
    updateBotStatus();

    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    try {
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: commands }
        );
        console.log('Zarejestrowano komendy slash.');
    } catch (error) {
        console.error(error);
    }

    const channel = await client.channels.fetch(PANEL_CHANNEL_ID);
    panelMessageId = await sendOrEditPanel(channel);
    startPanelAutoRefresh(channel);
});

function startPanelAutoRefresh(channel) {
    if (panelRefreshInterval) clearInterval(panelRefreshInterval);
    panelRefreshInterval = setInterval(async () => {
        if (!panelMessageId) {
            console.log('panelMessageId nie ustawiony');
            return;
        }
        try {
            const msg = await channel.messages.fetch(panelMessageId);
            await msg.edit({ embeds: [buildPanelEmbed()], components: [getPanelRow()] });
            console.log('Panel odświeżony');
        } catch (e) {
            console.error('Błąd odświeżania panelu:', e);
            clearInterval(panelRefreshInterval);
            panelRefreshInterval = null;
        }
    }, 10000);
}

client.on(Events.InteractionCreate, async interaction => {
    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;
        try {
            await command.execute(interaction);
        } catch (error) {
            console.error(error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: 'Wystąpił błąd podczas wykonywania komendy.', flags: 64 });
            }
        }
        return;
    }
    if (!interaction.isButton()) return;
    if (!panelMessageId || interaction.message.id !== panelMessageId) {
        await interaction.reply({ content: 'To nie jest aktywny panel!', flags: 64 });
        return;
    }

    const userId = interaction.user.id;
    const member = interaction.guild.members.cache.get(userId);
    const displayName = member ? member.displayName : interaction.user.username;
    const user = db.getUser(userId);

    let totalDuty = user ? user.total_duty : 0;
    let totalBreak = user ? user.total_break : 0;
    let newStatus = null, since = null;

    switch (interaction.customId) {
        case 'start':
            if (user && user.status === 'duty') {
                await interaction.reply({
                    content: 'Już jesteś na służbie!',
                    flags: 64
                });
                return;
            }
            if (user && user.status === 'break' && user.since) {
                newStatus = 'duty';
                since = Date.now();
            } else if (!user || !user.status) {
                newStatus = 'duty';
                since = Date.now();
                totalDuty = user ? user.total_duty : 0;
            }
            await sendTabletLog(
                client,
                LOG_CHANNEL_ID,
                'wejscie_na_sluzbe',
                interaction.user,
                { moderator: interaction.user.id }
            );
            db.upsertUser(userId, displayName, {
                total_duty: totalDuty,
                total_break: totalBreak,
                status: newStatus,
                since: since
            });
            await interaction.update({ embeds: [buildPanelEmbed()], components: [getPanelRow()] });
            updateBotStatus();
            return;
        case 'break':
            if (!user || user.status !== 'duty') {
                await interaction.reply({ content: 'Musisz być najpierw na służbie, aby przejść na przerwę!', flags: 64 });
                return;
            }
            if (user.since) {
                totalDuty += Date.now() - user.since;
            }
            newStatus = 'break';
            since = Date.now();
            await sendTabletLog(
                client,
                LOG_CHANNEL_ID,
                'przerwa',
                interaction.user,
                {
                    moderator: interaction.user.id,
                    sessionMs: user.since ? Date.now() - user.since : 0,
                    totalMs: totalDuty
                }
            );
            db.upsertUser(userId, displayName, {
                total_duty: totalDuty,
                total_break: totalBreak,
                status: newStatus,
                since: since
            });
            await interaction.update({ embeds: [buildPanelEmbed()], components: [getPanelRow()] });
            updateBotStatus();
            return;
        case 'end':
            if (user && user.status === 'duty' && user.since) {
                totalDuty += Date.now() - user.since;
            }
            if (user && user.status === 'break' && user.since) {
                totalBreak += Date.now() - user.since;
            }
            const sessionMs = user && user.since ? Date.now() - user.since : 0;
            const totalMs = totalDuty;

            const memberRoles = member.roles.cache.filter(r => r.id !== interaction.guild.id);
            const mainRole = memberRoles.sort((a, b) => b.position - a.position).first();
            const rolePayObj = db.getRolePay(mainRole.id);
            let payPerHour = 0;
            if (rolePayObj && rolePayObj.pay_per_hour) {
                payPerHour = Number(rolePayObj.pay_per_hour) || 0;
            }
            const sessionHours = sessionMs / 3600000;
            const earnings = Math.round(sessionHours * payPerHour);

            newStatus = null;
            since = null;

            db.upsertUser(userId, displayName, {
                total_duty: totalDuty,
                total_break: totalBreak,
                status: newStatus,
                since: since
            });

            await sendTabletLog(
                client,
                LOG_CHANNEL_ID,
                'zejscie_ze_sluzby',
                interaction.user,
                {
                    moderator: interaction.user.id,
                    sessionMs,
                    totalMs,
                    earnings
                }
            );

            await interaction.reply({
                content: buildEndDutyMessage(sessionMs, totalMs, earnings),
                flags: 64
            });

            await interaction.message.edit({ embeds: [buildPanelEmbed()], components: [getPanelRow()] });
            updateBotStatus();
            return;
        case 'status':
            let statusMsg = 'Nie jesteś na służbie ani na przerwie.';
            if (user && user.status === 'duty' && user.since)
                statusMsg = `Jesteś na służbie: ${formatDuration(Date.now() - user.since)}`;
            if (user && user.status === 'break' && user.since)
                statusMsg = `Jesteś na przerwie: ${formatDuration(Date.now() - user.since)}`;
            await interaction.reply({ content: statusMsg, flags: 64 });
            return;
    }
});

client.commands = new Collection();
const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        commands.push(command.data.toJSON());
    }
}

client.login(process.env.DISCORD_TOKEN);