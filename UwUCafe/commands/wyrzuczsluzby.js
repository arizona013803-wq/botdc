const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');
const { buildEndDutyMessage } = require('../panel');
const { sendTabletLog } = require('../utils');
const LOG_CHANNEL_ID = '1481743328289624186';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('wyrzuczsluzby')
        .setDescription('Zdejmuje użytkownika ze służby (Zarząd)')
        .addUserOption(option =>
            option.setName('uzytkownik')
                .setDescription('Użytkownik do wyrzucenia ze służby')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        const user = interaction.options.getUser('uzytkownik');
        const dbUser = db.getUser(user.id);

        if (!dbUser || dbUser.status !== 'duty' || !dbUser.since) {
            await interaction.reply({
                content: `Użytkownik <@${user.id}> nie jest aktualnie na służbie.`,
                allowedMentions: { users: [] },
                flags: 64
            });
            return;
        }

        const sessionMs = Date.now() - dbUser.since;
        const totalDuty = (dbUser.total_duty || 0) + sessionMs;

        db.upsertUser(user.id, user.username, {
            total_duty: totalDuty,
            total_break: dbUser.total_break,
            status: null,
            since: null
        });

        await sendTabletLog(
            interaction.client,
            LOG_CHANNEL_ID,
            'wyrzucenie_ze_sluzby',
            user,
            {
                moderator: interaction.user.id,
                sessionMs, 
                totalDuty,
                timestamp: Date.now()
            }
        );

        let replyMsg = `Użytkownik <@${user.id}> został wyrzucony ze służby.`;
        try {
            replyMsg = buildEndDutyMessage(sessionMs, totalDuty, 0);
        } catch {}

        await interaction.reply({
            content: replyMsg,
            allowedMentions: { users: [] },
            flags: 64
        });

        const panelChannel = await interaction.client.channels.fetch('1481742499339964497');
        require('../index').sendOrEditPanel(panelChannel);
    }
};