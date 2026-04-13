const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./db');
const { formatDuration } = require('./utils');

function buildPanelEmbed() {
    const onDuty = db.getAllByStatus('duty');
    const onBreak = db.getAllByStatus('break');
    const now = new Date();
    const timeString = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    return new EmbedBuilder()
        .setTitle('☕ Panel służby UwU Café')
        .setDescription('Kliknij przyciski poniżej, aby zarządzać swoją służbą.')
        .addFields(
            {
                name: `🟢 Na służbie (${onDuty.length})`,
                value: onDuty.length > 0
                    ? onDuty.map(u =>
                        `<@${u.user_id}> – ${formatDuration(u.since ? (Date.now() - u.since) : 0)}`
                    ).join('\n')
                    : 'Brak'
            },
            {
                name: `🟡 Na przerwie (${onBreak.length})`,
                value: onBreak.length > 0
                    ? onBreak.map(u =>
                        `<@${u.user_id}> – ${formatDuration(u.since ? (Date.now() - u.since) : 0)}`
                    ).join('\n')
                    : 'Brak'
            }
        )
        .setFooter({ text: `Czas liczony tygodniowo. Przerwa nie liczy się do wypłaty. • Godzina: ${timeString}` });
}

function getPanelRow() {
    return new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setCustomId('start')
                .setLabel('Rozpocznij służbę')
                .setStyle(ButtonStyle.Success),
            new ButtonBuilder()
                .setCustomId('break')
                .setLabel('Przerwa')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('end')
                .setLabel('Zakończ służbę')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('status')
                .setLabel('Mój status')
                .setStyle(ButtonStyle.Secondary)
        );
}

function buildEndDutyMessage(sessionMs, totalMs, earnings) {
    return `🔴 Zakończyłeś służbę!
🕒 Sesja: **${formatDuration(sessionMs)}** | Łącznie: **${formatDuration(totalMs)}**
💵 Zarobki: **$${earnings}**`;
}

module.exports = { buildPanelEmbed, getPanelRow, buildEndDutyMessage };
