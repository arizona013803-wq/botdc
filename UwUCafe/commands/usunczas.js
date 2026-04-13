const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { sendTabletLog } = require('../utils');
const LOG_CHANNEL_ID = '1481743328289624186';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('usunczas')
        .setDescription('Odejmuje czas pracy (w minutach) wybranemu użytkownikowi')
        .addUserOption(option =>
            option.setName('uzytkownik')
                .setDescription('Użytkownik, któremu odjąć czas')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('minuty')
                .setDescription('Liczba minut do odjęcia')
                .setRequired(true)
                .setMinValue(1))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const user = interaction.options.getUser('uzytkownik');
        const minutes = interaction.options.getInteger('minuty');
        const dbUser = db.getUser(user.id);

        if (!dbUser || !dbUser.total_duty || dbUser.total_duty <= 0) {
            await interaction.reply({
                content: `Użytkownik <@${user.id}> nie ma żadnego zapisanego czasu pracy.`,
                allowedMentions: { users: [] },
                flags: 64
            });
            return;
        }

        const toSubtract = minutes * 60 * 1000;
        const newDuty = Math.max(0, dbUser.total_duty - toSubtract);

        db.upsertUser(user.id, user.username, {
            total_duty: newDuty,
            total_break: dbUser.total_break,
            status: dbUser.status,
            since: dbUser.since
        });

        await sendTabletLog(
            interaction.client,
            LOG_CHANNEL_ID,
            'usunczas',
            user,
            {
                moderator: interaction.user.id,
                minutes,
                previousDuty: dbUser.total_duty,
                newDuty,
                timestamp: Date.now()
            }
        );

        await interaction.reply({
            content: `Odjęto ${minutes} minut z czasu pracy użytkownika <@${user.id}>.`,
            allowedMentions: { users: [] },
            flags: 64
        });
    }
};