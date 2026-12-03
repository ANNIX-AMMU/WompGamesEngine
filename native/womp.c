#define WOMP_BUILD
#define VK_NO_PROTOTYPES
#include "womp.h"
#include "shaders.inc"
#include <stdlib.h>

struct WompRenderer {
    VkDevice device;
    VkPipelineLayout layout;
    VkPipeline pipeline;
    PFN_vkDestroyPipelineLayout destroy_layout;
    PFN_vkDestroyPipeline destroy_pipeline;
    PFN_vkCmdBindPipeline bind;
    PFN_vkCmdSetViewport viewport;
    PFN_vkCmdSetScissor scissor;
    PFN_vkCmdPushConstants push;
    PFN_vkCmdDraw draw;
};

void womp_destroy(WompRenderer *r) {
    if (!r) return;
    if (r->pipeline) r->destroy_pipeline(r->device, r->pipeline, NULL);
    if (r->layout) r->destroy_layout(r->device, r->layout, NULL);
    free(r);
}

VkResult womp_create(VkDevice device, PFN_vkGetDeviceProcAddr get_proc,
                     VkRenderPass pass, uint32_t subpass, WompRenderer **out) {
    if (!out) return VK_ERROR_INITIALIZATION_FAILED;
    *out = NULL;
    if (!device || !get_proc || !pass) return VK_ERROR_INITIALIZATION_FAILED;
    WompRenderer *r = calloc(1, sizeof(*r));
    if (!r) return VK_ERROR_OUT_OF_HOST_MEMORY;
    r->device = device;
    VkResult result = VK_ERROR_INITIALIZATION_FAILED;
    VkShaderModule shaders[2] = {0};
    const uint32_t *code[] = {cube_vert, cube_frag};
    const size_t sizes[] = {sizeof(cube_vert), sizeof(cube_frag)};

#define LOAD(name) PFN_vk##name name = (PFN_vk##name)get_proc(device, "vk" #name)
    LOAD(CreateShaderModule);
    LOAD(DestroyShaderModule);
    LOAD(CreatePipelineLayout);
    LOAD(CreateGraphicsPipelines);
#undef LOAD
#define LOAD_MEMBER(member, name) r->member = (PFN_vk##name)get_proc(device, "vk" #name)
    LOAD_MEMBER(destroy_layout, DestroyPipelineLayout);
    LOAD_MEMBER(destroy_pipeline, DestroyPipeline);
    LOAD_MEMBER(bind, CmdBindPipeline);
    LOAD_MEMBER(viewport, CmdSetViewport);
    LOAD_MEMBER(scissor, CmdSetScissor);
    LOAD_MEMBER(push, CmdPushConstants);
    LOAD_MEMBER(draw, CmdDraw);
#undef LOAD_MEMBER

    if (!CreateShaderModule || !DestroyShaderModule || !CreatePipelineLayout ||
        !CreateGraphicsPipelines || !r->destroy_layout || !r->destroy_pipeline ||
        !r->bind || !r->viewport || !r->scissor || !r->push || !r->draw) goto cleanup;

    for (size_t i = 0; i < 2; ++i) {
        const VkShaderModuleCreateInfo info = {
            .sType = VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO,
            .codeSize = sizes[i], .pCode = code[i]
        };
        result = CreateShaderModule(device, &info, NULL, &shaders[i]);
        if (result != VK_SUCCESS) goto cleanup;
    }
    const VkPushConstantRange range = {VK_SHADER_STAGE_VERTEX_BIT, 0, 64};
    const VkPipelineLayoutCreateInfo layout_info = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO,
        .pushConstantRangeCount = 1, .pPushConstantRanges = &range
    };
    result = CreatePipelineLayout(device, &layout_info, NULL, &r->layout);
    if (result != VK_SUCCESS) goto cleanup;

    const VkPipelineShaderStageCreateInfo stages[] = {
        {.sType = VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO,
         .stage = VK_SHADER_STAGE_VERTEX_BIT, .module = shaders[0], .pName = "main"},
        {.sType = VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO,
         .stage = VK_SHADER_STAGE_FRAGMENT_BIT, .module = shaders[1], .pName = "main"}
    };
    const VkPipelineVertexInputStateCreateInfo vertices = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_VERTEX_INPUT_STATE_CREATE_INFO
    };
    const VkPipelineInputAssemblyStateCreateInfo assembly = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_INPUT_ASSEMBLY_STATE_CREATE_INFO,
        .topology = VK_PRIMITIVE_TOPOLOGY_TRIANGLE_LIST
    };
    const VkPipelineViewportStateCreateInfo viewport = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_VIEWPORT_STATE_CREATE_INFO,
        .viewportCount = 1, .scissorCount = 1
    };
    const VkPipelineRasterizationStateCreateInfo raster = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_RASTERIZATION_STATE_CREATE_INFO,
        .polygonMode = VK_POLYGON_MODE_FILL, .cullMode = VK_CULL_MODE_NONE, .lineWidth = 1.0f
    };
    const VkPipelineMultisampleStateCreateInfo samples = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_MULTISAMPLE_STATE_CREATE_INFO,
        .rasterizationSamples = VK_SAMPLE_COUNT_1_BIT
    };
    const VkPipelineDepthStencilStateCreateInfo depth = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_DEPTH_STENCIL_STATE_CREATE_INFO,
        .depthTestEnable = VK_TRUE, .depthWriteEnable = VK_TRUE, .depthCompareOp = VK_COMPARE_OP_LESS
    };
    const VkPipelineColorBlendAttachmentState color = {
        .colorWriteMask = VK_COLOR_COMPONENT_R_BIT | VK_COLOR_COMPONENT_G_BIT |
                          VK_COLOR_COMPONENT_B_BIT | VK_COLOR_COMPONENT_A_BIT
    };
    const VkPipelineColorBlendStateCreateInfo blend = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_COLOR_BLEND_STATE_CREATE_INFO,
        .attachmentCount = 1, .pAttachments = &color
    };
    const VkDynamicState states[] = {VK_DYNAMIC_STATE_VIEWPORT, VK_DYNAMIC_STATE_SCISSOR};
    const VkPipelineDynamicStateCreateInfo dynamic = {
        .sType = VK_STRUCTURE_TYPE_PIPELINE_DYNAMIC_STATE_CREATE_INFO,
        .dynamicStateCount = 2, .pDynamicStates = states
    };
    const VkGraphicsPipelineCreateInfo pipeline = {
        .sType = VK_STRUCTURE_TYPE_GRAPHICS_PIPELINE_CREATE_INFO,
        .stageCount = 2, .pStages = stages, .pVertexInputState = &vertices,
        .pInputAssemblyState = &assembly, .pViewportState = &viewport,
        .pRasterizationState = &raster, .pMultisampleState = &samples,
        .pDepthStencilState = &depth, .pColorBlendState = &blend, .pDynamicState = &dynamic,
        .layout = r->layout, .renderPass = pass, .subpass = subpass
    };
    result = CreateGraphicsPipelines(device, VK_NULL_HANDLE, 1, &pipeline, NULL, &r->pipeline);

cleanup:
    for (size_t i = 0; i < 2; ++i) {
        if (shaders[i]) DestroyShaderModule(device, shaders[i], NULL);
    }
    if (result == VK_SUCCESS) *out = r;
    else womp_destroy(r);
    return result;
}

void womp_draw_cube(WompRenderer *r, VkCommandBuffer commands,
                    VkExtent2D extent, const float mvp[16]) {
    if (!r || !commands || !mvp || !extent.width || !extent.height) return;
    const VkViewport view = {0, 0, (float)extent.width, (float)extent.height, 0, 1};
    const VkRect2D bounds = {{0, 0}, extent};
    r->bind(commands, VK_PIPELINE_BIND_POINT_GRAPHICS, r->pipeline);
    r->viewport(commands, 0, 1, &view);
    r->scissor(commands, 0, 1, &bounds);
    r->push(commands, r->layout, VK_SHADER_STAGE_VERTEX_BIT, 0, 64, mvp);
    r->draw(commands, 36, 1, 0, 0);
}
