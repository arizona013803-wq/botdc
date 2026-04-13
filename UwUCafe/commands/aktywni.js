const { SlashCommandBuilder } = require('discord.js');
const db = require('../db');
const { formatDuration } = require('../utils');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('aktywni')
        .setDescription('Pokazuje kto jest aktualnie na służbie'),
    async execute(interaction) {
        const onDuty = db.getAllByStatus ? db.getAllByStatus('duty') : [];
        if (!onDuty.length) {
            await interaction.reply({ content: 'Nikt nie jest aktualnie na służbie.', flags: 64 });
            return;
        }
        const msg = onDuty
            .map(u => {
                const czas = u.since ? formatDuration(Date.now() - u.since) : 'brak danych';
                return `<@${u.user_id}> (${czas})`;
            })
            .join('\n');
        await interaction.reply({ content: `Aktualnie na służbie:\n${msg}`, flags: 64 });
    }
};